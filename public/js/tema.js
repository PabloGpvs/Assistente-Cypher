/* Lojas do grupo (a mesma lista de src/modules/shared/lojas.js).
   Vendedor e gerente ficam na loja deles; ADMIN e diretor escolhem pela aba do menu e a escolha fica
   salva no aparelho. A loja define o visual: Leapmotor (verde) ou Omoda | Jaecoo (grafite). */
window.Lojas = (() => {
    const LISTA = [
        { id: "leapmotor", nome: "Leapmotor", tema: "leap" },
        { id: "omoda-jaecoo", nome: "Omoda | Jaecoo", tema: "oj" }
    ];
    const CHAVE = "cypher:loja";
    const usuario = () => { try { return JSON.parse(localStorage.getItem("cypher:usuario")); } catch { return null; } };
    const dados = id => LISTA.find(l => l.id === id) || LISTA[0];
    const todas = r => r === "ADMIN" || r === "DIRETOR"; // acessam as duas lojas
    const podeTrocar = () => todas(usuario()?.role);
    function atual() {
        const u = usuario();
        if (u && !todas(u.role)) return dados(u.store).id;
        let v = null;
        try { v = localStorage.getItem(CHAVE); } catch { /* sem armazenamento */ }
        return dados(v).id;
    }
    function definir(id) {
        try { localStorage.setItem(CHAVE, dados(id).id); } catch { /* sem armazenamento */ }
        location.reload();
    }
    return { LISTA, atual, dados, definir, podeTrocar };
})();

/* Tema do app: carregado no <head> de cada página para aplicar as cores antes de desenhar a tela.
   - Leapmotor: os mesmos cinco temas no computador e no celular: Verde noturno e Carbono (escuros),
     Limão, Claro (padrão do computador) e Bronze. Mais as chaves "Seguir o sistema" (computador) e
     "Igual ao computador" (celular).
   A escolha fica salva no próprio aparelho. A proposta aberta pelo cliente não carrega este arquivo:
   ela fica sempre com o visual da marca. */
window.Tema = (() => {
    // tema: o mesmo tema do computador (as cores vêm dele); a/b/c ficam com os ids antigos
    const MOVEL = {
        a: { nome: "Verde noturno", barra: "#0b2218", tema: "escuro" },
        e: { nome: "Carbono", barra: "#0a0b0b", tema: "carbono" },
        b: { nome: "Limão", barra: "#cdd975", tema: "limao" },
        d: { nome: "Claro", barra: "#14452f", tema: "claro" },
        c: { nome: "Bronze", barra: "#14452f", tema: "bronze" },
        pc: { nome: "Igual ao computador", barra: null }
    };
    const PC = {
        escuro: { nome: "Verde noturno", barra: "#0b2218" },
        carbono: { nome: "Carbono", barra: "#0a0b0b" },
        limao: { nome: "Limão", barra: "#cdd975" },
        claro: { nome: "Claro", barra: "#14452f" },
        bronze: { nome: "Bronze", barra: "#14452f" },
        sistema: { nome: "Seguir o sistema" }
    };
    const ESCUROS = ["escuro", "carbono"];
    const CHAVE_MOVEL = "cypher:temaMovel", CHAVE_PC = "cypher:temaPc", CHAVE_OJ = "cypher:temaOj", CHAVE_OJ_MOVEL = "cypher:temaOjMovel";
    // Loja Omoda | Jaecoo: tom escuro (padrão, grafite) ou claro (prata), igual no computador e no celular
    const OJ = {
        escuro: { nome: "Grafite" },
        claro: { nome: "Prata" },
        vermelho: { nome: "Vermelho" },
        azul: { nome: "Azul-marinho" },
        menta: { nome: "Menta" },
        sistema: { nome: "Seguir o sistema" }
    };
    // ...e no celular, opções próprias, como na Leapmotor
    const OJ_MOVEL = {
        a: { nome: "Grafite", barra: "#181a19", claro: false },
        b: { nome: "Menta", barra: "#0d0e0e", claro: true },
        c: { nome: "Prata", barra: "#eef0f2", claro: true },
        d: { nome: "Vermelho", barra: "#a3121c", claro: false, vermelho: true },
        e: { nome: "Azul-marinho", barra: "#14284d", claro: false, azul: true },
        pc: { nome: "Igual ao computador", barra: null }
    };
    const celular = matchMedia("(max-width: 600px)");
    const sistemaEscuro = matchMedia("(prefers-color-scheme: dark)");

    function ler(chave, validos, padrao) {
        try { const v = localStorage.getItem(chave); return validos[v] ? v : padrao; } catch { return padrao; }
    }
    function gravar(chave, valor) {
        try { localStorage.setItem(chave, valor); } catch { /* sem armazenamento: vale só nesta visita */ }
    }
    const movel = () => ler(CHAVE_MOVEL, MOVEL, "a");
    const pc = () => ler(CHAVE_PC, PC, "claro");
    const oj = () => ler(CHAVE_OJ, OJ, "escuro");
    const ojMovel = () => ler(CHAVE_OJ_MOVEL, OJ_MOVEL, "pc");

    function aplicar() {
        const raiz = document.documentElement;
        const m = movel(), p = pc();
        const noCelular = celular.matches;
        const lojaOj = Lojas.dados(Lojas.atual()).tema === "oj";
        raiz.dataset.loja = Lojas.atual();
        raiz.classList.toggle("loja-oj", lojaOj);
        if (lojaOj) raiz.classList.remove("lp-carbono", "lp-limao", "lp-bronze");
        Object.keys(MOVEL).forEach(k => raiz.classList.remove(`tm-${k}`));
        const meta = document.querySelector('meta[name="theme-color"]');
        // Cor da barra do celular (theme-color). No iPhone com o app na tela de início, a barra de status
        // fica por cima do cabeçalho; com cabeçalho claro, "barra-clara" põe uma faixa escura atrás da hora.
        const barra = cor => {
            if (meta) meta.content = cor;
            const h = String(cor || "").replace("#", "");
            const [r, g, b] = h.length === 6 ? [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) : [0, 0, 0];
            raiz.classList.toggle("barra-clara", (0.299 * r + 0.587 * g + 0.114 * b) > 160);
        };
        if (lojaOj) {
            // As regras da loja partem do tom escuro; o tom claro soma a classe oj-claro
            const t = oj(), mo = ojMovel();
            const doCelular = noCelular && mo !== "pc";
            const claro = doCelular ? OJ_MOVEL[mo].claro : t === "claro" || t === "menta" || (t === "sistema" && !sistemaEscuro.matches);
            raiz.classList.add("escuro");
            raiz.classList.toggle("oj-claro", claro);
            raiz.classList.toggle("oj-vermelho", doCelular ? !!OJ_MOVEL[mo].vermelho : t === "vermelho");
            raiz.classList.toggle("oj-azul", doCelular ? !!OJ_MOVEL[mo].azul : t === "azul"); // como o vermelho, em azul-marinho
            raiz.classList.toggle("oj-menta", !doCelular && t === "menta"); // claro, com o menu quase preto da marca e destaques em menta
            Object.keys(OJ_MOVEL).forEach(k => raiz.classList.toggle(`ojm-${k}`, doCelular && k === mo));
            barra(doCelular ? OJ_MOVEL[mo].barra : t === "menta" ? "#0d0e0e" : (claro ? "#eef0f2" : "#181a19"));
            return;
        }
        raiz.classList.remove("oj-claro", "oj-vermelho", "oj-azul", "oj-menta", ...Object.keys(OJ_MOVEL).map(k => `ojm-${k}`));
        if (m !== "pc") raiz.classList.add(`tm-${m}`);
        // No celular vale o tema do celular; com "Igual ao computador", segue a escolha do computador
        const doPc = p === "sistema" ? (sistemaEscuro.matches ? "escuro" : "claro") : p;
        const tema = noCelular && m !== "pc" ? MOVEL[m].tema : doPc;
        raiz.classList.toggle("escuro", ESCUROS.includes(tema));
        raiz.classList.toggle("lp-carbono", tema === "carbono");
        raiz.classList.toggle("lp-limao", tema === "limao");
        raiz.classList.toggle("lp-bronze", tema === "bronze");
        barra(PC[tema]?.barra || "#14452f");
    }
    // Tema em uso agora, num nome só (o mesmo do Copiloto): o cartão e a simulação saem nas cores dele.
    // Leapmotor: carbono, escuro (Verde noturno), claro, limao, bronze. Omoda | Jaecoo: grafite, prata, vermelho, azul, menta.
    function visual() {
        const c = document.documentElement.classList;
        if (Lojas.dados(Lojas.atual()).tema === "oj") {
            if (c.contains("oj-menta") || c.contains("ojm-b")) return "menta";
            if (c.contains("oj-vermelho")) return "vermelho";
            if (c.contains("oj-azul")) return "azul";
            if (c.contains("oj-claro")) return "prata";
            return "grafite";
        }
        if (c.contains("lp-carbono")) return "carbono";
        if (c.contains("lp-limao")) return "limao";
        if (c.contains("lp-bronze")) return "bronze";
        return c.contains("escuro") ? "escuro" : "claro";
    }

    function definirMovel(t) { if (MOVEL[t]) { gravar(CHAVE_MOVEL, t); aplicar(); } }
    function definirPc(t) { if (PC[t]) { gravar(CHAVE_PC, t); aplicar(); } }
    function definirOj(t) { if (OJ[t]) { gravar(CHAVE_OJ, t); aplicar(); } }
    function definirOjMovel(t) { if (OJ_MOVEL[t]) { gravar(CHAVE_OJ_MOVEL, t); aplicar(); } }

    // Girar o tablet, redimensionar a janela ou o Windows trocar de claro/escuro: reaplica
    celular.addEventListener?.("change", aplicar);
    sistemaEscuro.addEventListener?.("change", aplicar);
    // Outra aba mudou o tema: acompanha
    addEventListener("storage", ev => {
        if (ev.key === CHAVE_MOVEL || ev.key === CHAVE_PC || ev.key === CHAVE_OJ || ev.key === CHAVE_OJ_MOVEL) aplicar();
        if (ev.key === "cypher:loja") location.reload(); // o ADMIN trocou de loja em outra aba
    });
    document.addEventListener("DOMContentLoaded", aplicar);
    aplicar();

    return { MOVEL, PC, OJ, OJ_MOVEL, movel, pc, oj, ojMovel, definirMovel, definirPc, definirOj, definirOjMovel, aplicar, visual };
})();
