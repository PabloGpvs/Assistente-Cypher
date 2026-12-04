// App instalável (PWA): registra o service worker e oferece "Instalar app".
// - Android/computador (Chrome, Edge): botão que abre a instalação do navegador.
// - iPhone/iPad (Safari): dica de como adicionar à Tela de Início.
// Se a pessoa fechar o aviso, ele não volta neste aparelho.
(() => {
    if ("serviceWorker" in navigator) {
        navigator.serviceWorker.register("/sw.js").catch(() => { /* sem PWA: o site funciona igual */ });
    }

    const CHAVE = "cypher:pwaDispensado";
    const instalado = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
    const dispensado = () => { try { return localStorage.getItem(CHAVE) === "1"; } catch { return false; } };
    // Na tela de login o aviso atrapalharia o formulário: aparece depois de entrar
    if (instalado || dispensado() || location.pathname === "/login.html") return;

    function aviso(html, aoInstalar) {
        if (document.querySelector(".pwa-aviso")) return;
        const caixa = document.createElement("div");
        caixa.className = "pwa-aviso";
        caixa.setAttribute("role", "dialog");
        caixa.setAttribute("aria-label", "Instalar o app");
        caixa.innerHTML = `
            <img src="/img/icon-192.png" alt="" width="40" height="40">
            <div class="pwa-aviso-texto">${html}</div>
            ${aoInstalar ? '<button type="button" class="btn btn-primario pwa-instalar">Instalar</button>' : ""}
            <button type="button" class="pwa-fechar" aria-label="Fechar">×</button>`;
        caixa.querySelector(".pwa-fechar").addEventListener("click", () => {
            try { localStorage.setItem(CHAVE, "1"); } catch { /* vale só nesta visita */ }
            caixa.remove();
        });
        if (aoInstalar) caixa.querySelector(".pwa-instalar").addEventListener("click", () => aoInstalar(caixa));
        document.body.appendChild(caixa);
    }

    window.addEventListener("beforeinstallprompt", evento => {
        evento.preventDefault();
        aviso("<strong>Instale o Cypher</strong><span>Abra direto da tela inicial, em tela cheia.</span>", async caixa => {
            evento.prompt();
            await evento.userChoice.catch(() => null);
            caixa.remove();
        });
    });
    window.addEventListener("appinstalled", () => document.querySelector(".pwa-aviso")?.remove());

    // Safari do iPhone/iPad não tem botão de instalar: mostra o caminho
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const safari = /safari/i.test(navigator.userAgent) && !/crios|fxios|edgios/i.test(navigator.userAgent);
    if (ios && safari) {
        window.addEventListener("load", () => setTimeout(() => aviso(
            "<strong>Instale o Cypher</strong><span>Toque em <b>Compartilhar</b> (o quadrado com a seta para cima) e depois em <b>Adicionar à Tela de Início</b>.</span>"
        ), 1500));
    }
})();
