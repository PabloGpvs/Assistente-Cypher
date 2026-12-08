// Abertura do Cypher: o selo roxo no meio da tela, como o WhatsApp e o Instagram fazem ao abrir.
// - Depois de entrar (login): o selo sai de onde está, vai para o meio, o fundo roxo-escuro toma a
//   tela a partir dele e segue para a loja. Na loja, a abertura se desfaz e mostra a tela.
// - No app instalado (tela de início do celular): toda vez que o app é aberto, o selo aparece no meio
//   e some em seguida (uma vez por abertura do app, não a cada troca de tela).
// Carregado no <head> de cada tela, antes do CSS: assim a tela já nasce coberta e não pisca.
window.Abertura = (() => {
    const VEIO_DO_LOGIN = "cypher:abertura";
    const JA_ABRIU = "cypher:abriuApp";
    const ler = k => { try { return sessionStorage.getItem(k); } catch { return null; } };
    const gravar = (k, v) => { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch { /* sem armazenamento */ } };
    const app = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
    const semMovimento = matchMedia("(prefers-reduced-motion: reduce)").matches;

    const veioDoLogin = ler(VEIO_DO_LOGIN) === "1";
    const abrindoApp = app && !ler(JA_ABRIU);
    // Cobre a tela (CSS: html.abrindo) até a abertura ficar pronta
    if (veioDoLogin || abrindoApp) document.documentElement.classList.add("abrindo");

    // Selo: o símbolo no centro de um medalhão, com o nome e a função no anel
    function emblema(logo) {
        let marcas = "";
        for (let a = 0; a < 360; a += 6) {
            const r = Math.PI / 180 * a, fim = a % 30 === 0 ? 170 : 174;
            marcas += `<line x1="${(200 + 178 * Math.cos(r)).toFixed(1)}" y1="${(200 + 178 * Math.sin(r)).toFixed(1)}" x2="${(200 + fim * Math.cos(r)).toFixed(1)}" y2="${(200 + fim * Math.sin(r)).toFixed(1)}" class="${a % 30 === 0 ? "cy-marca-maior" : ""}"/>`;
        }
        const id = `cySelo${Math.random().toString(36).slice(2, 7)}`;
        return `<div class="cy-selo">
            <svg viewBox="0 0 400 400"><defs><path id="${id}c" d="M60,200 A140,140 0 0,1 340,200"/><path id="${id}b" d="M48,200 A152,152 0 0,0 352,200"/></defs>
                <circle cx="200" cy="200" r="182" class="cy-anel-fino"/><circle cx="200" cy="200" r="160" class="cy-anel-fino"/><circle cx="200" cy="200" r="120" class="cy-anel-medio"/>
                <g class="cy-marcas">${marcas}</g>
                <text text-anchor="middle" class="cy-selo-nome"><textPath href="#${id}c" startOffset="50%">CYPHER • ASSISTENTE COMERCIAL</textPath></text>
                <text text-anchor="middle" class="cy-selo-funcao"><textPath href="#${id}b" startOffset="50%">COPILOTO DE VENDAS</textPath></text>
            </svg>
            <span class="cy-selo-centro">${logo || ""}</span>
        </div>`;
    }

    function camada(classe) {
        const div = document.createElement("div");
        div.id = "abertura";
        div.className = classe;
        div.setAttribute("aria-hidden", "true");
        // O símbolo vem do shell.js ("const Shell" não fica em window)
        const logo = typeof Shell !== "undefined" && Shell.logo ? Shell.logo() : "";
        div.innerHTML = `<div class="abertura-fundo"></div><div class="abertura-selo">${emblema(logo)}</div>`;
        document.body.appendChild(div);
        return div;
    }

    // Selo no meio, que se desfaz e mostra a tela
    function abrirEsconder(continua) {
        const c = camada(continua ? "abertura-continua" : "abertura-entra");
        document.documentElement.classList.remove("abrindo");
        const espera = semMovimento ? 150 : continua ? 420 : 2100; // app aberto pela tela de início: o selo fica uns 2 s
        setTimeout(() => {
            c.classList.add("abertura-saindo");
            setTimeout(() => c.remove(), 700);
        }, espera);
    }

    document.addEventListener("DOMContentLoaded", () => {
        if (!veioDoLogin && !abrindoApp) return;
        gravar(VEIO_DO_LOGIN, null);
        gravar(JA_ABRIU, "1");
        abrirEsconder(veioDoLogin);
    });

    // Depois de entrar: o selo vai de onde está para o meio e o roxo-escuro toma a tela a partir dele
    function depoisDoLogin(destino, origem) {
        gravar(VEIO_DO_LOGIN, "1");
        gravar(JA_ABRIU, "1");
        if (semMovimento || !document.body.animate) { location.href = destino; return; }
        const c = camada("abertura-indo");
        const selo = c.querySelector(".abertura-selo");
        const fundo = c.querySelector(".abertura-fundo");
        const W = innerWidth, H = innerHeight;
        const r = origem?.getBoundingClientRect();
        const visivel = r && r.width > 0 && r.bottom > 0 && r.top < H;
        const cx = visivel ? r.left + r.width / 2 : W / 2;
        const cy = visivel ? r.top + r.height / 2 : H / 2;
        const tamanho = selo.getBoundingClientRect().width || 260;
        if (visivel) origem.style.visibility = "hidden";
        selo.animate([
            { transform: `translate(${cx - W / 2}px, ${cy - H / 2}px) scale(${visivel ? r.width / tamanho : 0.55})`, opacity: visivel ? 1 : 0 },
            { transform: "translate(0, 0) scale(1)", opacity: 1 }
        ], { duration: 950, easing: "cubic-bezier(.2, .8, .2, 1)", fill: "both" });
        fundo.animate([
            { clipPath: `circle(0px at ${cx}px ${cy}px)` },
            { clipPath: `circle(${Math.ceil(Math.hypot(W, H))}px at ${cx}px ${cy}px)` }
        ], { duration: 1050, easing: "cubic-bezier(.65, 0, .35, 1)", fill: "both" });
        setTimeout(() => { location.href = destino; }, 1500);
    }

    return { emblema, depoisDoLogin };
})();
