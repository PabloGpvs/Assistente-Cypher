/* Tema do app: carregado no <head> de cada página para aplicar as cores antes de desenhar a tela.
   - Celular: o vendedor escolhe Verde noturno, Limão, Bronze ou "Igual ao computador".
   - Computador: Claro (padrão), Escuro ou Seguir o sistema.
   A escolha fica salva no próprio aparelho. A proposta aberta pelo cliente não carrega este arquivo:
   ela fica sempre com o visual da marca. */
window.Tema = (() => {
    const MOVEL = {
        a: { nome: "Verde noturno", barra: "#0b2218" },
        b: { nome: "Limão", barra: "#cdd975" },
        c: { nome: "Bronze", barra: "#14452f" },
        pc: { nome: "Igual ao computador", barra: null }
    };
    const PC = {
        claro: { nome: "Claro" },
        escuro: { nome: "Escuro" },
        sistema: { nome: "Seguir o sistema" }
    };
    const CHAVE_MOVEL = "cypher:temaMovel", CHAVE_PC = "cypher:temaPc";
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

    function aplicar() {
        const raiz = document.documentElement;
        const m = movel(), p = pc();
        const noCelular = celular.matches;
        Object.keys(MOVEL).forEach(k => raiz.classList.remove(`tm-${k}`));
        if (m !== "pc") raiz.classList.add(`tm-${m}`);
        const pcEscuro = p === "escuro" || (p === "sistema" && sistemaEscuro.matches);
        // No celular vale o tema do celular; com "Igual ao computador", segue a escolha do computador
        const escuro = noCelular && m !== "pc" ? m === "a" : pcEscuro;
        raiz.classList.toggle("escuro", escuro);
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.content = noCelular && m !== "pc" ? MOVEL[m].barra : (escuro ? "#0b2218" : "#14452f");
    }
    function definirMovel(t) { if (MOVEL[t]) { gravar(CHAVE_MOVEL, t); aplicar(); } }
    function definirPc(t) { if (PC[t]) { gravar(CHAVE_PC, t); aplicar(); } }

    // Girar o tablet, redimensionar a janela ou o Windows trocar de claro/escuro: reaplica
    celular.addEventListener?.("change", aplicar);
    sistemaEscuro.addEventListener?.("change", aplicar);
    // Outra aba mudou o tema: acompanha
    addEventListener("storage", ev => { if (ev.key === CHAVE_MOVEL || ev.key === CHAVE_PC) aplicar(); });
    document.addEventListener("DOMContentLoaded", aplicar);
    aplicar();

    return { MOVEL, PC, movel, pc, definirMovel, definirPc, aplicar };
})();
