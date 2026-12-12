// Busca por voz: botão de microfone ao lado de uma caixa de texto. Usa o reconhecimento de voz do
// próprio navegador (Chrome, Edge, Android e iPhone), em português; sem custo e sem servidor.
// No PC, quando o navegador não tem ditado (Firefox, Brave, Opera) ou o ditado dele não responde, entra o
// plano B (voz-local.js): grava e transcreve no próprio computador, sem custo. No celular sem ditado, ou com o
// microfone bloqueado, o botão explica o que fazer (microfone do teclado, ditado do Windows Win + H).
// Voz.ligar(campo, { antesDe, aoTerminar, classe }) — antesDe: elemento antes do qual o botão entra.

const Voz = (() => {
    const Reconhecimento = window.SpeechRecognition || window.webkitSpeechRecognition;
    const ICONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6"/></svg>';

    const celular = () => matchMedia("(pointer: coarse)").matches;
    const iphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
    const windows = () => /Windows/.test(navigator.userAgent);
    // Brave e Opera mostram o recurso, mas o serviço de voz não responde neles
    const navegadorSemDitado = () => Boolean(navigator.brave) || /OPR\/|Opera/.test(navigator.userAgent);

    const temPlanoB = () => !celular() && typeof VozLocal !== "undefined" && VozLocal.disponivel();
    // O ditado deste navegador já falhou antes (ex.: outro navegador baseado no Chrome sem o serviço do Google)
    const CHAVE_LOCAL = "cypher-voz-local";
    const lembrarLocal = () => { try { localStorage.setItem(CHAVE_LOCAL, "1"); } catch { /* sem armazenamento */ } };
    const preferirLocal = () => { try { return localStorage.getItem(CHAVE_LOCAL) === "1"; } catch { return false; } };

    function plano_b() {
        if (celular()) return "Toque na caixa de texto e use o microfone do teclado do celular.";
        if (windows()) return "Ou clique na caixa de texto e aperte Win + H para ditar pelo Windows.";
        return "Ou use o Chrome ou o Edge.";
    }

    function explicar(motivo) {
        const textos = {
            "sem-suporte": `Este navegador não tem ditado. Abra o Cypher no Chrome ou no Edge. ${plano_b()}`,
            "inseguro": `O microfone só funciona pelo endereço https do Cypher (ou em localhost no computador). ${plano_b()}`,
            "network": `O ditado deste navegador não respondeu. Confira a internet ou abra no Chrome ou no Edge. ${plano_b()}`,
            "not-allowed": iphone()
                ? "O microfone está bloqueado. No iPhone: Ajustes > Safari > Microfone > Permitir, e ative o Ditado em Ajustes > Geral > Teclado."
                : "O navegador bloqueou o microfone. Clique no cadeado ao lado do endereço do site, em Microfone, escolha Permitir e tente de novo.",
            "service-not-allowed": iphone()
                ? "Ative o Ditado do iPhone em Ajustes > Geral > Teclado e tente de novo."
                : `O navegador não liberou o serviço de voz. ${plano_b()}`,
            "audio-capture": `Não achei um microfone funcionando neste aparelho. ${plano_b()}`,
            "nao-comecou": `O ditado não começou. Feche outros apps que usam o microfone e tente de novo. ${plano_b()}`
        };
        UI.erro(textos[motivo] || `Não consegui ouvir. Tente de novo. ${plano_b()}`);
    }

    function ligar(campo, { antesDe, aoTerminar, classe = "" } = {}) {
        if (!campo) return null;
        const botao = document.createElement("button");
        botao.type = "button";
        botao.className = `btn-voz ${classe}`.trim();
        botao.title = "Falar a pergunta";
        botao.setAttribute("aria-label", "Falar a pergunta");
        botao.innerHTML = ICONE;
        (antesDe?.parentNode || campo.parentNode).insertBefore(botao, antesDe || campo.nextSibling);

        let rec = null, texto = "", inicial = "", deuErro = false, vigia = null;
        const parar = () => { try { rec?.stop(); } catch { /* já parou */ } };
        const desligar = () => {
            clearTimeout(vigia);
            botao.classList.remove("ouvindo");
            botao.title = "Falar a pergunta";
            campo.placeholder = campo.dataset.placeholderVoz || "";
            rec = null;
        };

        // Plano B: grava e transcreve no próprio computador
        let local = null, ocupado = false, trocarParaLocal = false;
        async function ouvirLocal() {
            if (ocupado) return;
            if (local) return local.parar();
            const primeiraVez = !VozLocal.jaBaixado();
            const baixando = VozLocal.carregar(p => {
                if (!local && ocupado) campo.placeholder = `Preparando o reconhecimento de voz… ${p}%`;
            });
            baixando.catch(() => {}); // o erro é tratado abaixo, depois da gravação
            if (primeiraVez) UI.info("Na primeira vez no PC o Cypher baixa o reconhecimento de voz (uns 80 MB). Depois fica guardado e é na hora.");
            inicial = campo.value.trim();
            campo.dataset.placeholderVoz ??= campo.placeholder;
            botao.classList.add("ouvindo");
            botao.title = "Ouvindo… toque para parar";
            campo.placeholder = "Pode falar…";
            ocupado = true;
            try {
                local = await VozLocal.gravar();
                ocupado = false;
                const audio = await local.audio;
                local = null;
                ocupado = true;
                botao.classList.remove("ouvindo");
                botao.title = "Entendendo…";
                if (!audio) return UI.info("Não ouvi nada. Toque no microfone e fale de novo.");
                campo.placeholder = VozLocal.jaBaixado() ? "Entendendo…" : "Preparando o reconhecimento de voz…";
                await baixando;
                campo.placeholder = "Entendendo…";
                const falado = await VozLocal.transcrever(audio);
                if (!falado) return UI.info("Não entendi. Toque no microfone e fale de novo, perto do microfone.");
                campo.value = inicial ? `${inicial} ${falado}` : falado;
                campo.dispatchEvent(new Event("input", { bubbles: true }));
                aoTerminar?.(campo.value.trim());
            } catch (erro) {
                const nome = erro?.name || "";
                if (nome === "NotAllowedError" || nome === "SecurityError") explicar("not-allowed");
                else if (nome === "NotFoundError" || nome === "NotReadableError") explicar("audio-capture");
                else UI.erro(`Não consegui preparar o reconhecimento de voz (${erro?.message || "erro"}). Confira a internet e tente de novo. Ou clique na caixa de texto e aperte Win + H para ditar pelo Windows.`);
            } finally {
                local = null;
                ocupado = false;
                desligar();
            }
        }

        botao.addEventListener("click", () => {
            if (rec) return parar();
            if (local || ocupado) return ouvirLocal();
            if (!Reconhecimento || navegadorSemDitado() || preferirLocal()) {
                campo.focus();
                if (temPlanoB()) return ouvirLocal();
                return explicar(window.isSecureContext ? "sem-suporte" : "inseguro");
            }
            if (!window.isSecureContext) { campo.focus(); return explicar("inseguro"); }

            rec = new Reconhecimento();
            rec.lang = "pt-BR";
            rec.interimResults = true;
            rec.continuous = false;
            rec.maxAlternatives = 1;
            texto = "";
            deuErro = false;
            inicial = campo.value.trim();
            botao.classList.add("ouvindo");
            botao.title = "Ouvindo… toque para parar";
            campo.dataset.placeholderVoz ??= campo.placeholder;
            campo.placeholder = "Pode falar…";

            // Se o navegador nem começar a ouvir em alguns segundos, avisa em vez de ficar parado
            let comecou = false;
            rec.onstart = () => { comecou = true; };
            rec.onaudiostart = () => { comecou = true; };
            vigia = setTimeout(() => {
                if (comecou || !rec) return;
                deuErro = true;
                try { rec.abort(); } catch { /* nada */ }
                desligar();
                if (temPlanoB()) { lembrarLocal(); return ouvirLocal(); }
                explicar("nao-comecou");
            }, 6000);

            rec.onresult = ev => {
                texto = [...ev.results].map(r => r[0].transcript).join(" ").trim();
                campo.value = inicial ? `${inicial} ${texto}` : texto;
                campo.dispatchEvent(new Event("input", { bubbles: true }));
            };
            rec.onerror = ev => {
                deuErro = true;
                if (ev.error === "aborted") return;
                if (ev.error === "no-speech") UI.info("Não ouvi nada. Toque no microfone e fale de novo.");
                // O ditado do navegador não respondeu: daqui pra frente usa o plano B no PC
                else if (["network", "service-not-allowed", "language-not-supported"].includes(ev.error) && temPlanoB()) {
                    if (navigator.onLine !== false) lembrarLocal();
                    trocarParaLocal = true; // começa depois que o ditado do navegador terminar de fechar (onend)
                } else explicar(ev.error);
            };
            rec.onend = () => {
                const ativo = rec;
                desligar();
                if (trocarParaLocal) { trocarParaLocal = false; return ouvirLocal(); }
                if (!ativo) return;
                if (texto) aoTerminar?.(campo.value.trim());
                else if (!deuErro) UI.info("Não entendi. Toque no microfone e fale de novo, perto do aparelho.");
            };
            try { rec.start(); }
            catch { deuErro = true; desligar(); explicar("nao-comecou"); }
        });
        return botao;
    }

    return { ligar, disponivel: Boolean(Reconhecimento) || (typeof VozLocal !== "undefined" && VozLocal.disponivel()) };
})();
