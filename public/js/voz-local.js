// Plano B da busca por voz no PC: para navegadores sem ditado (Brave, Opera, Firefox) ou quando o ditado
// do navegador não responde. Grava o áudio, para sozinho quando a pessoa termina de falar e transcreve
// no próprio computador (voz-worker.js, Whisper). Nada vai para o servidor do Cypher.
// VozLocal.disponivel() · VozLocal.carregar(aoProgresso) · VozLocal.gravar({ aoFalar }) -> { parar, audio }
// · VozLocal.transcrever(audio) -> texto

const VozLocal = (() => {
    const Contexto = window.AudioContext || window.webkitAudioContext;
    let worker = null;
    let carregando = null;
    let pronto = false;
    let seq = 0;
    const pendentes = new Map();
    const arquivos = new Map();
    let aoProgresso = null;

    const disponivel = () => Boolean(window.isSecureContext && navigator.mediaDevices?.getUserMedia && window.MediaRecorder
        && window.Worker && Contexto && window.OfflineAudioContext && window.WebAssembly);

    function iniciar() {
        if (worker) return worker;
        worker = new Worker("/js/voz-worker.js", { type: "module" });
        worker.onmessage = ({ data }) => {
            if (data.tipo === "progresso") {
                arquivos.set(data.arquivo, data);
                let carregado = 0, total = 0;
                for (const a of arquivos.values()) { carregado += a.carregado; total += a.total; }
                aoProgresso?.(total ? Math.min(99, Math.round((carregado / total) * 100)) : 0);
            } else if (data.tipo === "pronto") {
                pronto = true;
                pendentes.get("carregar")?.resolve();
                pendentes.delete("carregar");
            } else if (data.tipo === "texto") {
                pendentes.get(data.id)?.resolve(data.texto);
                pendentes.delete(data.id);
            } else if (data.tipo === "erro") {
                const chave = data.id ?? "carregar";
                pendentes.get(chave)?.reject(new Error(data.mensagem));
                pendentes.delete(chave);
                if (chave === "carregar") carregando = null;
            }
        };
        worker.onerror = ev => {
            ev.preventDefault?.();
            for (const p of pendentes.values()) p.reject(new Error(ev.message || "O reconhecimento de voz não abriu."));
            pendentes.clear();
            worker = null;
            carregando = null;
        };
        return worker;
    }

    function carregar(progresso) {
        aoProgresso = progresso || null;
        if (pronto) return Promise.resolve();
        if (carregando) return carregando;
        carregando = new Promise((resolve, reject) => {
            pendentes.set("carregar", { resolve, reject });
            iniciar().postMessage({ tipo: "carregar" });
        });
        return carregando;
    }

    const jaBaixado = () => pronto;

    // Grava até a pessoa parar de falar (1,5 s de silêncio), até 20 s, ou até chamar parar()
    async function gravar({ aoFalar } = {}) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } });
        const gravador = new MediaRecorder(stream);
        const partes = [];
        gravador.ondataavailable = e => { if (e.data?.size) partes.push(e.data); };
        const ctx = new Contexto();
        const analisador = ctx.createAnalyser();
        analisador.fftSize = 2048;
        ctx.createMediaStreamSource(stream).connect(analisador);
        const amostra = new Float32Array(analisador.fftSize);
        // Depois do aviso de permissão do microfone o navegador pode criar o medidor "pausado"
        await ctx.resume().catch(() => {});
        // Medidor sem funcionar: grava por tempo fixo (6 s, ou até tocar de novo) e transcreve do mesmo jeito
        const semMedidor = ctx.state !== "running";

        let falou = semMedidor;
        let parado = false;
        const inicio = Date.now();
        let ultimoSom = inicio;
        let ruido = 0, medidas = 0;
        let terminar;
        const fim = new Promise(r => { terminar = r; });

        function parar() {
            if (parado) return;
            parado = true;
            clearInterval(vigia);
            try { gravador.state !== "inactive" && gravador.stop(); } catch { terminar(); }
        }
        gravador.onstop = () => {
            stream.getTracks().forEach(t => t.stop());
            ctx.close().catch(() => {});
            terminar();
        };
        const vigia = setInterval(() => {
            if (semMedidor) { if (Date.now() - inicio > 6000) parar(); return; }
            analisador.getFloatTimeDomainData(amostra);
            let soma = 0;
            for (const v of amostra) soma += v * v;
            const nivel = Math.sqrt(soma / amostra.length);
            const agora = Date.now();
            // Primeiros 300 ms: mede o ruído do ambiente para saber o que é voz
            if (agora - inicio < 300) { ruido += nivel; medidas++; return; }
            const limite = Math.max(0.01, (medidas ? ruido / medidas : 0) * 3);
            if (nivel > limite) {
                if (!falou) aoFalar?.();
                falou = true;
                ultimoSom = agora;
            }
            if ((falou && agora - ultimoSom > 1500) || (!falou && agora - inicio > 8000) || agora - inicio > 20000) parar();
        }, 100);
        gravador.start();

        return {
            parar,
            audio: fim.then(async () => {
                if (!falou || !partes.length) return null;
                return paraWhisper(new Blob(partes, { type: gravador.mimeType || "audio/webm" }));
            })
        };
    }

    // Áudio gravado -> mono 16 kHz (o formato que o Whisper usa)
    async function paraWhisper(blob) {
        const dados = await blob.arrayBuffer();
        const tmp = new Contexto();
        let som;
        try { som = await tmp.decodeAudioData(dados); }
        finally { tmp.close().catch(() => {}); }
        const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(som.duration * 16000)), 16000);
        const fonte = off.createBufferSource();
        fonte.buffer = som;
        fonte.connect(off.destination);
        fonte.start();
        // Cópia própria: o buffer do áudio vai inteiro para o worker
        return (await off.startRendering()).getChannelData(0).slice();
    }

    // O Whisper às vezes "inventa" frases em áudio quase mudo (legendas de vídeo do treino)
    const INVENTADO = /amara\.org|legenda|inscreva-se|obrigad[oa] por assistir|tradu[cç][aã]o e legendas|^\W*$/i;

    function transcrever(audio) {
        const id = ++seq;
        return new Promise((resolve, reject) => {
            pendentes.set(id, { resolve, reject });
            iniciar().postMessage({ tipo: "transcrever", id, audio }, [audio.buffer]);
        }).then(texto => (INVENTADO.test(texto) ? "" : texto.replace(/^[\s"'“]+|[\s"'”]+$/g, "")));
    }

    return { disponivel, carregar, jaBaixado, gravar, transcrever };
})();
