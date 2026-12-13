// Núcleo do front do Assistente Cypher: sessão, chamadas à API e formatação.

const App = (() => {
    const CHAVE_TOKEN = "cypher:token";
    const CHAVE_USUARIO = "cypher:usuario";

    const token = () => localStorage.getItem(CHAVE_TOKEN);
    const usuario = () => {
        try { return JSON.parse(localStorage.getItem(CHAVE_USUARIO)); } catch { return null; }
    };
    const logado = () => Boolean(token());

    function salvarSessao({ token, user }) {
        localStorage.setItem(CHAVE_TOKEN, token);
        localStorage.setItem(CHAVE_USUARIO, JSON.stringify(user));
    }

    // Atualiza só os dados do usuário guardados (ex.: depois de trocar o nome)
    function atualizarUsuario(user) {
        localStorage.setItem(CHAVE_USUARIO, JSON.stringify({ ...usuario(), ...user }));
    }

    function sair() {
        localStorage.removeItem(CHAVE_TOKEN);
        localStorage.removeItem(CHAVE_USUARIO);
        apagarCopias().finally(() => { location.href = "/login.html"; });
    }

    // ---- Sem internet --------------------------------------------------------------------------
    // O catálogo (fichas, preços, fotos, comparações, condições, argumentos) fica guardado neste
    // aparelho a cada consulta. Sem internet, a tela usa a última cópia e avisa de quando ela é.
    // Dados de clientes, propostas, contas e as respostas do Assistente nunca ficam guardados.
    const GUARDAVEL = /^\/api\/(models|compare|arguments|condicoes|glossario|market|recomendacao\/perguntas|search|treino\/progresso|auth\/me|assistant\/status)(\/|\?|$)/;
    const CAIXA = "cypher-dados";
    const temCaixa = () => typeof caches !== "undefined";
    const lojaAtual = () => (window.Lojas && Lojas.atual()) || "-";
    // "/api/models?" e "/api/models" são a mesma consulta
    const chaveCopia = caminho => `/__copia/${lojaAtual()}/${usuario()?.id || "-"}${caminho.replace(/[?&]+$/, "")}`;

    function guardarCopia(caminho, dados) {
        if (!temCaixa()) return;
        const corpo = new Response(JSON.stringify(dados), { headers: { "Content-Type": "application/json", "X-Salvo-Em": new Date().toISOString() } });
        caches.open(CAIXA).then(c => c.put(chaveCopia(caminho), corpo)).catch(() => {});
    }

    async function lerCopia(caminho) {
        if (!temCaixa()) return null;
        try {
            const r = await (await caches.open(CAIXA)).match(chaveCopia(caminho));
            return r ? { dados: await r.json(), salvoEm: r.headers.get("X-Salvo-Em") } : null;
        } catch { return null; }
    }

    // Com internet, no máximo a cada 12 horas por loja, baixa o catálogo inteiro em segundo plano:
    // assim qualquer ficha abre sem internet, mesmo a que o vendedor ainda não tinha aberto.
    const DOZE_HORAS = 12 * 60 * 60 * 1000;
    async function prepararSemInternet() {
        if (!temCaixa() || !logado() || navigator.onLine === false) return;
        const marca = `cypher:copiaCatalogo:${lojaAtual()}:${usuario()?.id || "-"}`;
        let ultima = 0;
        try { ultima = Number(localStorage.getItem(marca)) || 0; } catch { /* sem localStorage */ }
        if (Date.now() - ultima < DOZE_HORAS) return;
        try {
            const modelos = await api("/api/models");
            for (const c of ["/api/models?own=true", "/api/condicoes", "/api/market", "/api/market/prices", "/api/glossario", "/api/arguments", "/api/recomendacao/perguntas", "/api/treino/progresso"]) {
                await api(c).catch(() => {});
            }
            for (const m of modelos) {
                await api(`/api/models/${encodeURIComponent(m.slug)}`).catch(() => {});
                await api(`/api/models/${encodeURIComponent(m.slug)}/photos`).catch(() => {});
            }
            localStorage.setItem(marca, String(Date.now()));
        } catch { /* tenta de novo na próxima abertura */ }
    }
    if (location.pathname !== "/login.html") {
        window.addEventListener("load", () => setTimeout(prepararSemInternet, 3000), { once: true });
    }

    function apagarCopias() {
        try {
            Object.keys(localStorage).filter(k => k.startsWith("cypher:copiaCatalogo:")).forEach(k => localStorage.removeItem(k));
        } catch { /* sem localStorage */ }
        return temCaixa() ? caches.delete(CAIXA).catch(() => {}) : Promise.resolve();
    }

    function avisarSemInternet(salvoEm) {
        let barra = document.querySelector(".aviso-offline");
        if (!barra) {
            barra = document.createElement("div");
            barra.className = "aviso-offline";
            barra.setAttribute("role", "status");
            document.body.appendChild(barra);
            window.addEventListener("online", () => barra.remove(), { once: true });
        }
        const quando = salvoEm ? ` de ${dataHora(salvoEm)}` : "";
        barra.title = "O Assistente e os contatos voltam quando a internet voltar.";
        barra.innerHTML = `<strong>Sem internet</strong><span>dados salvos${quando}</span>`;
    }

    const semInternet = () => {
        const erro = new Error("Sem internet: confira o Wi-Fi ou os dados móveis e tente de novo.");
        erro.semInternet = true;
        return erro;
    };

    function irParaLogin() {
        const volta = encodeURIComponent(location.pathname + location.search);
        location.href = `/login.html?volta=${volta}`;
    }

    // Páginas internas chamam no início: sem login, vai para a tela de entrar
    function exigirLogin() {
        if (!logado()) return irParaLogin();
        if (usuario()?.mustChangePassword && !location.pathname.startsWith("/minha-conta")) {
            location.replace("/minha-conta.html?troca=1");
        }
    }

    async function api(caminho, { method = "GET", body } = {}) {
        const headers = { "Content-Type": "application/json" };
        if (token()) headers.Authorization = `Bearer ${token()}`;
        // Loja aberta no sistema (o servidor só aceita a troca vinda de um ADMIN)
        if (window.Lojas) headers["X-Loja"] = Lojas.atual();

        const guardavel = method === "GET" && GUARDAVEL.test(caminho);
        let resposta;
        try {
            if (guardavel && navigator.onLine === false) throw semInternet();
            resposta = await fetch(caminho, { method, headers, body: body ? JSON.stringify(body) : undefined });
        } catch {
            const copia = guardavel ? await lerCopia(caminho) : null;
            if (copia) {
                avisarSemInternet(copia.salvoEm);
                return copia.dados;
            }
            throw semInternet();
        }

        if (resposta.status === 401 && !caminho.includes("/auth/login")) {
            const motivo = (await resposta.json().catch(() => ({}))).error;
            localStorage.removeItem(CHAVE_TOKEN);
            localStorage.removeItem(CHAVE_USUARIO);
            if (motivo) sessionStorage.setItem("cypher:motivoSaida", motivo);
            await apagarCopias();
            irParaLogin();
            throw new Error("Sessão expirada.");
        }
        if (resposta.status === 204) return null;

        const dados = await resposta.json().catch(() => ({}));
        if (resposta.status === 403 && dados.code === "TROCA_SENHA" && !location.pathname.startsWith("/minha-conta")) {
            location.href = "/minha-conta.html?troca=1";
            throw new Error(dados.error);
        }
        if (!resposta.ok) {
            const erro = new Error(dados.error || "Não foi possível concluir a ação.");
            erro.status = resposta.status;
            if (dados.existente) erro.existente = dados.existente;
            throw erro;
        }
        if (guardavel) guardarCopia(caminho, dados);
        return dados;
    }

    // Formatação
    function escapar(texto) {
        return String(texto ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    }

    const moeda = v => v == null ? "—" : Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
    const numero = (v, casas = 0) => v == null || v === "" ? "—" : Number(v).toLocaleString("pt-BR", { maximumFractionDigits: casas });
    // Datas sem hora (meia-noite UTC) são mostradas como estão, sem voltar um dia pelo fuso do Brasil
    const data = v => !v ? "—" : new Date(v).toLocaleDateString("pt-BR", /^\d{4}-\d{2}-\d{2}(T00:00:00(\.000)?Z)?$/.test(String(v)) ? { timeZone: "UTC" } : {});
    const dataHora = v => v ? new Date(v).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—";

    const STATUS = {
        OFICIAL: { rotulo: "Oficial", classe: "oficial", dica: "Dado confirmado em fonte oficial" },
        ESTIMADO: { rotulo: "Estimado", classe: "estimado", dica: "Valor estimado: conferir antes de passar ao cliente" },
        NAO_CONFIRMADO: { rotulo: "Não confirmado", classe: "nao-confirmado", dica: "Informação não confirmada" }
    };

    function selo(status, compacto = false) {
        const s = STATUS[status] || STATUS.NAO_CONFIRMADO;
        return `<span class="selo selo-${s.classe}" title="${s.dica}">${compacto ? "" : s.rotulo}</span>`;
    }

    // Linha de fonte e data, exigida em toda informação
    // link=false quando a linha já está dentro de outro link (cartões de resultado)
    function fonte(source, updatedAt, link = true) {
        const nome = escapar(source?.name || "Fonte não informada");
        const quando = data(source?.checkedAt || updatedAt);
        const url = /^https?:\/\//.test(source?.url || "") ? source.url : null;
        const rotulo = url && link ? `<a href="${escapar(url)}" target="_blank" rel="noopener" class="fonte-link">${nome} ↗</a>` : nome;
        return `<span class="fonte" title="Fonte e data em que foi conferida">${rotulo} · conferido em ${quando}</span>`;
    }

    const MOTOR = { BEV: "100% elétrico", REEV: "Ultra-Híbrido (REEV)", PHEV: "Híbrido plug-in", HEV: "Híbrido", MHEV: "Híbrido leve", ICE: "Combustão" };

    // Silhueta lateral do veículo (no lugar de foto enquanto as imagens oficiais não são cadastradas)
    function silhueta(tipo = "SUV", cor = "#14452f") {
        const corpos = {
            SUV: "M18 78 L30 56 Q40 40 66 36 L150 32 Q182 32 204 50 L232 58 Q262 62 270 72 L272 86 L18 86 Z",
            HATCH: "M28 80 L40 60 Q52 44 80 40 L150 38 Q178 40 196 56 L232 62 Q256 66 262 76 L262 88 L28 88 Z",
            SEDAN: "M14 80 L38 62 Q60 46 92 44 L160 42 Q186 44 206 58 L250 64 Q272 68 276 78 L276 88 L14 88 Z"
        };
        const vidros = {
            SUV: "M70 42 L148 38 Q174 38 194 54 L76 56 Z",
            HATCH: "M84 46 L148 44 Q170 46 186 58 L88 60 Z",
            SEDAN: "M96 50 L158 48 Q180 50 196 60 L98 62 Z"
        };
        const t = corpos[tipo] ? tipo : "SUV";
        return `<svg class="silhueta" viewBox="0 0 290 110" aria-hidden="true">
            <defs><linearGradient id="g${cor.slice(1)}" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stop-color="${cor}" stop-opacity=".95"/><stop offset="1" stop-color="${cor}" stop-opacity=".45"/></linearGradient></defs>
            <ellipse cx="145" cy="98" rx="128" ry="6" fill="#14452f" opacity=".12"/>
            <path d="${corpos[t]}" fill="url(#g${cor.slice(1)})"/>
            <path d="${vidros[t]}" fill="#0b0d10" opacity=".55"/>
            <circle cx="74" cy="86" r="16" fill="#0b0d10"/><circle cx="74" cy="86" r="8" fill="#2a2f37"/>
            <circle cx="222" cy="86" r="16" fill="#0b0d10"/><circle cx="222" cy="86" r="8" fill="#2a2f37"/>
        </svg>`;
    }

    // Foto de capa do modelo, ou a silhueta quando ainda não há foto
    function imagem(m, classe = "") {
        if (m?.photo) return `<img class="foto-veiculo ${classe}" src="${escapar(m.photo)}" alt="${escapar(m.fullName || m.name || "Veículo")}" loading="lazy">`;
        return silhueta(m?.bodyType, m?.color || "#14452f");
    }

    const param = nome => new URLSearchParams(location.search).get(nome);

    return {
        token, usuario, logado, salvarSessao, atualizarUsuario, sair, irParaLogin, exigirLogin, api,
        escapar, moeda, numero, data, dataHora, selo, fonte, silhueta, imagem, param, MOTOR, STATUS
    };
})();
