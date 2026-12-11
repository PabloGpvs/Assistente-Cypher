// Estrutura comum das telas internas (o visual muda com a loja: Leapmotor ou Omoda | Jaecoo):
// - computador: barra lateral verde à esquerda com as telas, a conta e "Sair" no rodapé
// - tablet/celular: cabeçalho com botão MENU (menu lateral) e barra inferior
//   com as 4 telas mais usadas no atendimento.
// Use <body data-pagina="inicio">. Depende de js/app.js.

const Shell = (() => {
    const ICONES = {
        qualcombina: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.2"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3"/>',
        copiloto: '<path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/><path d="M12 8.2l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9z"/>',
        condicoes: '<path d="M3.5 12.6V4.5a1 1 0 0 1 1-1h8.1l8 8a1.4 1.4 0 0 1 0 2l-6.1 6.1a1.4 1.4 0 0 1-2 0z"/><circle cx="8" cy="8" r="1.6"/><path d="M10.5 15.5l5-5"/>',
        clientes: '<rect x="4.5" y="3" width="15" height="18" rx="2.2"/><path d="M2.5 7.5h2M2.5 12h2M2.5 16.5h2"/><circle cx="12" cy="10" r="2.6"/><path d="M8 17c.7-2 2.2-3.1 4-3.1s3.3 1.1 4 3.1"/>',
        guia: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5M8 7.5h8M8 11h5"/>',
        inicio: '<path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
        veiculos: '<path d="M4 15l1.6-5A2 2 0 0 1 7.5 8.6h9a2 2 0 0 1 1.9 1.4L20 15M3 15h18v3a1 1 0 0 1-1 1h-1.5M6.5 19H4a1 1 0 0 1-1-1v-3"/><circle cx="7.5" cy="18" r="1.6"/><circle cx="16.5" cy="18" r="1.6"/>',
        comparador: '<path d="M8 4v16M16 4v16M4 8h8M12 16h8"/>',
        assistente: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z"/>',
        argumentos: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
        calculadora: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h2M12 11h2M16 11h0M8 15h2M12 15h2M8 18h2M12 18h4"/>',
        mercado: '<path d="M4 19h16M6 16l4-5 3 3 5-7"/>',
        viagem: '<circle cx="6" cy="18" r="2"/><path d="M8 18h6.5a3.5 3.5 0 0 0 0-7h-5a3.5 3.5 0 0 1 0-7H16"/><path d="M18 9.5c-1.7-1.9-2.6-3.3-2.6-4.4a2.6 2.6 0 0 1 5.2 0c0 1.1-.9 2.5-2.6 4.4z"/><circle cx="18" cy="5.1" r=".8"/>',
        admin: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
        conta: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
        sair: '<path d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5M14 8l4 4-4 4M18 12H8"/>',
        menu: '<path d="M4 7h16M4 12h16M4 17h16"/>'
    };

    const icone = nome => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[nome]}</svg>`;
    const e = t => App.escapar(t);

    // Menu enxuto de assistente informativo: sem funil, agenda nem painel de vendas; Contatos é só o
    // cadastro leve (nome e WhatsApp). Argumentos e Calculadora viraram botões dentro do Assistente IA;
    // Cadastros fica em Minha conta (gestores).
    function itens() {
        return [
            { id: "inicio", rotulo: "Início", curto: "Início", href: "/", grupo: "Atendimento" },
            { id: "qualcombina", rotulo: "Qual combina?", curto: "Combina", href: "/qual-combina.html", grupo: "Atendimento" },
            { id: "guia", rotulo: "Guia de vendas", curto: "Guia", href: "/guia.html", grupo: "Atendimento" },
            { id: "clientes", rotulo: "Contatos", curto: "Contatos", href: "/clientes.html", grupo: "Atendimento" },
            { id: "assistente", rotulo: "Assistente IA", curto: "IA", href: "/assistente.html", grupo: "Produto" },
            { id: "veiculos", rotulo: "Veículos", curto: "Veículos", href: "/veiculos.html", grupo: "Produto" },
            { id: "comparador", rotulo: "Comparador", curto: "Comparar", href: "/comparador.html", grupo: "Produto" },
            { id: "condicoes", rotulo: "Condições especiais", curto: "Condições", href: "/condicoes.html", grupo: "Produto" },
            { id: "mercado", rotulo: "Mercado", curto: "Mercado", href: "/mercado.html", grupo: "Produto" }
        ];
    }
    // Telas que saíram do menu acendem o item de onde se chega nelas
    const ACENDE = { argumentos: "assistente", admin: "conta" };
    // Link discreto no pé do menu: só ensina a instalar a extensão do WhatsApp
    const rodapeCopiloto = pagina => `<a class="nav-rodape${pagina === "copiloto" ? " ativo" : ""}" href="/instalar-copiloto.html"${pagina === "copiloto" ? ' aria-current="page"' : ""}>${icone("copiloto")}<span>Instalar Copiloto do WhatsApp</span></a>`;

    // Telas da barra inferior no celular: as de consulta (Contatos fica no "Mais")
    const NA_BARRA = ["inicio", "veiculos", "comparador", "assistente"];

    // Links agrupados (Atendimento, Produto, Gestão) com o título de cada grupo
    function links(lista, atual) {
        let grupo = null;
        return lista.map(i => {
            const titulo = i.grupo !== grupo ? `<span class="nav-grupo">${e(i.grupo)}</span>` : "";
            grupo = i.grupo;
            return `${titulo}<a href="${i.href}" ${atual(i.id)}>${icone(i.id)}<span>${i.rotulo}</span></a>`;
        }).join("");
    }

    // Abas de loja: ADMIN e DIRETOR trocam entre as lojas; os outros só veem a loja deles
    function abasLoja() {
        const atual = Lojas.atual();
        if (!Lojas.podeTrocar()) return "";
        return `<div class="loja-abas" role="tablist" aria-label="Loja">${Lojas.LISTA.map(l =>
            `<button type="button" role="tab" data-loja="${l.id}" aria-selected="${l.id === atual}" class="${l.id === atual ? "ativo" : ""}">${e(l.nome)}</button>`).join("")}</div>`;
    }

    function montar() {
        App.exigirLogin();
        // Dentro da gaveta da calculadora flutuante: só o conteúdo, sem menu; links abrem na página de fora
        if (window.self !== window.top && new URLSearchParams(location.search).has("embutido")) {
            document.documentElement.classList.add("embutido");
            document.head.insertAdjacentHTML("beforeend", '<base target="_top">');
            faixaDaMarca(document.body.dataset.pagina);
            montado();
            return;
        }
        const loja = Lojas.dados(Lojas.atual());
        const pagina = ACENDE[document.body.dataset.pagina] || document.body.dataset.pagina || "";
        const usuario = App.usuario();
        const lista = itens();
        const atual = id => id === pagina ? 'class="ativo" aria-current="page"' : "";
        const perfil = { ADMIN: "Administrador", DIRETOR: "Diretor", GERENTE: "Gerente", VENDEDOR: "Vendedor" }[usuario?.role] || usuario?.role || "";
        const inicial = e((usuario?.name || "?").charAt(0).toUpperCase());

        // Cabeçalho
        const topo = document.createElement("header");
        topo.className = "topbar";
        topo.innerHTML = `
            <a class="marca" href="/" title="Assistente Cypher - início">
                <span class="marca-simbolo">${logo()}</span>
                <span class="marca-texto">Cypher<small>${e(loja.nome)}</small></span>
            </a>
            ${abasLoja()}
            <nav class="topnav" aria-label="Navegação principal">
                ${links(lista, atual)}
            </nav>
            ${rodapeCopiloto(pagina)}
            <a class="topbar-usuario" href="/minha-conta.html" title="Minha conta">
                <span class="avatar">${inicial}</span>
                <span><strong>${e((usuario?.name || "").split(" ")[0])}</strong><small>${e(perfil)}</small></span>
            </a>
            <button class="topbar-sair" type="button" title="Sair">${icone("sair")}<span>Sair</span></button>
            <button class="btn-menu" type="button" aria-label="Abrir menu" aria-expanded="false"><span class="avatar btn-menu-avatar">${inicial}</span>${icone("menu")}<span>Menu</span></button>`;

        // Menu lateral (tablet/celular)
        const gaveta = document.createElement("div");
        gaveta.innerHTML = `
            <div class="gaveta-fundo" data-fechar></div>
            <aside class="gaveta" aria-label="Menu" aria-hidden="true">
                <div class="gaveta-topo">
                    <span class="marca"><span class="marca-simbolo">${logo()}</span><span class="marca-texto">Cypher<small>${e(loja.nome)}</small></span></span>
                    <button type="button" data-fechar aria-label="Fechar menu"><svg class="icone-x" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
                </div>
                ${abasLoja()}
                <a class="gaveta-usuario" href="/minha-conta.html">
                    <span class="avatar">${inicial}</span>
                    <span><strong>${e(usuario?.name || "")}</strong><small>${e(perfil)}</small></span>
                </a>
                <nav class="gaveta-itens">
                    ${links(lista, atual)}
                    <hr>
                    ${rodapeCopiloto(pagina)}
                    <a href="/minha-conta.html" ${atual("conta")}>${icone("conta")}<span>Minha conta</span></a>
                    <button type="button" class="nav-sair">${icone("sair")}<span>Sair</span></button>
                </nav>
            </aside>`;

        // Barra inferior
        const barra = document.createElement("nav");
        barra.className = "tabbar";
        barra.setAttribute("aria-label", "Atalhos");
        barra.innerHTML = lista.filter(i => NA_BARRA.includes(i.id))
            .map(i => `<a href="${i.href}" ${atual(i.id)}>${icone(i.id)}<span>${i.curto}</span></a>`).join("")
            + `<button type="button" class="tabbar-mais" aria-label="Mais opções">${icone("menu")}<span>Mais</span></button>`;

        document.body.prepend(topo);
        document.body.append(...gaveta.children, barra);
        document.body.classList.add("com-shell");

        // Celular: com o teclado aberto, a barra de baixo some para não ocupar o espaço da conversa
        const ehCampo = el => !!el?.matches?.("textarea, [contenteditable='true'], input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=range]):not([type=file]):not([type=color])");
        document.addEventListener("focusin", ev => { if (ehCampo(ev.target)) document.body.classList.add("teclado-aberto"); });
        document.addEventListener("focusout", () => setTimeout(() => {
            if (!ehCampo(document.activeElement)) document.body.classList.remove("teclado-aberto");
        }, 60));

        const botaoMenu = topo.querySelector(".btn-menu");
        const aside = document.querySelector(".gaveta");
        const abrir = () => {
            document.body.classList.add("gaveta-aberta");
            botaoMenu.setAttribute("aria-expanded", "true");
            aside.setAttribute("aria-hidden", "false");
            aside.querySelector("[data-fechar]").focus();
        };
        const fechar = () => {
            document.body.classList.remove("gaveta-aberta");
            botaoMenu.setAttribute("aria-expanded", "false");
            aside.setAttribute("aria-hidden", "true");
        };
        botaoMenu.addEventListener("click", abrir);
        barra.querySelector(".tabbar-mais").addEventListener("click", abrir);
        document.querySelectorAll("[data-fechar]").forEach(b => b.addEventListener("click", fechar));
        document.querySelector(".nav-sair").addEventListener("click", App.sair);
        document.querySelectorAll(".loja-abas [data-loja]").forEach(b => b.addEventListener("click", () => {
            if (b.dataset.loja !== Lojas.atual()) Lojas.definir(b.dataset.loja);
        }));
        topo.querySelector(".topbar-sair").addEventListener("click", App.sair);

        document.addEventListener("keydown", ev => {
            if (ev.key === "Escape" && document.body.classList.contains("gaveta-aberta")) fechar();
            // Atalho: "/" foca a busca universal de qualquer tela
            if (ev.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) {
                ev.preventDefault();
                const campo = document.querySelector("[data-busca]");
                if (campo) campo.focus(); else location.href = "/?foco=1";
            }
        });

        faixaDaMarca(document.body.dataset.pagina);
        avisoModo();
        buscarNovidades(pagina);
        calculadoraFlutuante();
        montado();
    }

    // Calculadora flutuante: botão "Calcular" em todas as telas, que abre a calculadora numa gaveta
    // (à direita no computador, de baixo para cima no celular) sem sair da tela. Na ficha de um carro
    // nosso (body[data-calc-versao]) ela já abre com aquele carro. Some onde já existe calculadora,
    // no Assistente IA (a caixa da conversa fica embaixo) e no contato (barra de ações no celular).
    const SEM_CALCULADORA = ["calculadora", "assistente", "cliente"];
    function calculadoraFlutuante() {
        if (SEM_CALCULADORA.includes(document.body.dataset.pagina)) return;
        const botao = document.createElement("button");
        botao.type = "button";
        botao.className = "fab-calc";
        botao.title = "Calculadora: financiamento, custo de uso, troca e viagem";
        botao.setAttribute("aria-label", "Abrir a calculadora");
        botao.innerHTML = `<span class="fab-calc-icone">${icone("calculadora")}</span><span class="fab-calc-texto">Calcular</span>`;
        const gaveta = document.createElement("div");
        gaveta.className = "calc-gaveta";
        gaveta.setAttribute("aria-hidden", "true");
        gaveta.innerHTML = `<div class="calc-fundo" data-calc-fechar></div>
            <aside class="calc-painel" role="dialog" aria-modal="true" aria-label="Calculadora">
                <div class="calc-cab">
                    <span class="calc-titulo">${icone("calculadora")}Calculadora</span>
                    <a class="calc-tela" href="/calculadora.html">Abrir em tela cheia</a>
                    <button type="button" class="calc-x" data-calc-fechar aria-label="Fechar a calculadora"><svg class="icone-x" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
                </div>
                <iframe title="Calculadora"></iframe>
            </aside>`;
        document.body.append(botao, gaveta);
        document.body.classList.add("com-calc");
        const quadro = gaveta.querySelector("iframe");
        let carregado = "";
        const abrir = () => {
            const versao = document.body.dataset.calcVersao;
            const busca = versao ? `versao=${encodeURIComponent(versao)}` : "";
            const url = `/calculadora.html?embutido=1${busca ? `&${busca}` : ""}`;
            if (url !== carregado) { quadro.src = url; carregado = url; }
            gaveta.querySelector(".calc-tela").href = `/calculadora.html${busca ? `?${busca}` : ""}`;
            document.body.classList.add("calc-aberta");
            gaveta.setAttribute("aria-hidden", "false");
            gaveta.querySelector(".calc-x").focus();
        };
        const fechar = () => {
            if (!document.body.classList.contains("calc-aberta")) return;
            document.body.classList.remove("calc-aberta");
            gaveta.setAttribute("aria-hidden", "true");
            botao.focus();
        };
        botao.addEventListener("click", abrir);
        gaveta.querySelectorAll("[data-calc-fechar]").forEach(b => b.addEventListener("click", fechar));
        document.addEventListener("keydown", ev => { if (ev.key === "Escape") fechar(); });
    }

    // Selo de novidade: Mercado e Condições especiais mudaram desde a última visita deste aparelho?
    // Guarda quando o vendedor viu cada tela (por loja); na primeira vez mostra o que mudou nas últimas 2 semanas.
    const chaveVisto = tela => `cypher:novo:${tela}:${Lojas.atual()}`;
    const PRIMEIRA_VEZ = 14 * 86400000;
    const lerVisto = tela => { try { return localStorage.getItem(chaveVisto(tela)); } catch { return null; } };
    const marcarVisto = (...telas) => { const agora = new Date().toISOString(); telas.forEach(t => { try { localStorage.setItem(chaveVisto(t), agora); } catch { /* sem armazenamento */ } }); };
    let promessaNovidades = Promise.resolve({ mercado: [], condicoes: [], total: 0 });
    // O menu é montado no DOMContentLoaded, depois dos scripts da página: o Início espera por ele
    let montado;
    const menuPronto = new Promise(r => { montado = r; });

    function buscarNovidades(pagina) {
        const telas = ["mercado", "condicoes"];
        const desde = {};
        for (const t of telas) {
            const visto = lerVisto(t) || new Date(Date.now() - PRIMEIRA_VEZ).toISOString();
            if (t === pagina) marcarVisto(t); // está vendo a tela agora
            else desde[t] = visto;
        }
        if (!Object.keys(desde).length) return;
        promessaNovidades = App.api(`/api/novidades?${new URLSearchParams(desde)}`).then(n => {
            mostrarSelos(n);
            return n;
        }).catch(() => ({ mercado: [], condicoes: [], total: 0 }));
    }

    function mostrarSelos(n) {
        document.querySelectorAll(".nav-novo").forEach(el => el.remove());
        for (const t of ["mercado", "condicoes"]) {
            if (!n[t]?.length) continue;
            document.querySelectorAll(`.topnav a[href="/${t}.html"], .gaveta-itens a[href="/${t}.html"]`)
                .forEach(a => a.insertAdjacentHTML("beforeend", `<span class="nav-novo" title="${n[t].length} novidade${n[t].length > 1 ? "s" : ""}">novo</span>`));
        }
        const mais = document.querySelector(".tabbar-mais");
        if (mais && n.total) mais.insertAdjacentHTML("beforeend", '<span class="nav-novo nav-novo-ponto" aria-label="Novidades"></span>');
    }

    // Início: o quadro "O que mudou" usa as mesmas novidades; "Já vi" limpa os selos
    const novidades = () => menuPronto.then(() => promessaNovidades);
    function jaVi() {
        marcarVisto("mercado", "condicoes");
        promessaNovidades = Promise.resolve({ mercado: [], condicoes: [], total: 0 });
        document.querySelectorAll(".nav-novo").forEach(el => el.remove());
    }

    // Cabeçalho das telas (div.topo) vira a faixa da marca, igual à do Assistente IA:
    // ícone da tela no hexágono (ou na bolinha, na Omoda | Jaecoo) ao lado do título
    function faixaDaMarca(pagina) {
        const topo = document.querySelector("main > .topo");
        if (!topo || topo.classList.contains("faixa-marca")) return;
        const texto = topo.firstElementChild;
        if (!texto) return;
        const nome = ICONES[pagina] ? pagina : ICONES[ACENDE[pagina]] ? ACENDE[pagina] : "assistente";
        const titulo = document.createElement("div");
        titulo.className = "faixa-titulo";
        titulo.innerHTML = `<span class="faixa-icone" aria-hidden="true">${icone(nome)}</span>`;
        topo.insertBefore(titulo, texto);
        titulo.appendChild(texto);
        topo.classList.add("faixa-marca");
    }

    // Logo Cypher: hexágono em "C", olho no triângulo e gravata borboleta. Fundo sempre transparente.
    // As cores vêm do CSS (--logo-c1/--logo-c2: degradê do "C" na cor da marca; --logo-tinta: triângulo,
    // olho e gravata, claro sobre fundo escuro e escuro sobre fundo claro; --logo-no: nó da gravata).
    let logoSeq = 0;
    function logo() {
        const g = `cypher-c-${++logoSeq}`;
        return `<svg viewBox="0 0 64 64" aria-hidden="true">
            <defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" style="stop-color: var(--logo-c1, #e3ec9a)"/>
                <stop offset="1" style="stop-color: var(--logo-c2, #9fb43a)"/>
            </linearGradient></defs>
            <polygon class="logo-c" points="54.52,21.90 54.52,15.50 32.00,2.50 9.48,15.50 9.48,41.50 32.00,54.50 54.52,41.50 54.52,35.10 46.20,35.10 46.20,36.70 32.00,44.90 17.80,36.70 17.80,20.30 32.00,12.10 46.20,20.30 46.20,21.90" fill="url(#${g})"/>
            <g class="logo-tinta" fill="none" stroke-linejoin="round" stroke-linecap="round" style="stroke: var(--logo-tinta, #ffffff)">
            <polygon points="32.00,14.60 18.37,38.20 45.63,38.20" stroke-width="2.1"/>
            <path d="M23.6 29 Q32 22.2 40.4 29 Q32 35.8 23.6 29 Z" stroke-width="1.9"/>
            <path d="M21.19 35.4 H42.81" stroke-width="1.6"/>
            </g>
            <circle cx="32" cy="29" r="3.1" style="fill: var(--logo-tinta, #ffffff)"/>
            <path d="M24.5 53 L24.5 62 L32 57.5 Z M39.5 53 L39.5 62 L32 57.5 Z" stroke-width="1.2" stroke-linejoin="round" style="fill: var(--logo-tinta, #ffffff); stroke: var(--logo-tinta, #ffffff)"/>
            <rect x="30" y="55.4" width="4" height="4.2" rx="1" style="fill: var(--logo-no, #d6e2da)"/>
        </svg>`;
    }

    async function avisoModo() {
        try {
            const saude = await fetch("/api/health").then(r => r.json());
            if (saude.mode === "demonstracao" && !sessionStorage.getItem("cypher:avisoModo")) {
                sessionStorage.setItem("cypher:avisoModo", "1");
                UI.info("Modo demonstração: dados em memória. Configure o banco (DATABASE_URL) para salvar de verdade.");
            }
        } catch { /* sem aviso */ }
    }

    return { montar, logo, icone, novidades, jaVi };
})();

// Listas de escolha (select) com o visual do tema: no computador, a lista que abre é nossa (a do navegador
// fica azul e não segue o tema). O select original continua na página, escondido: formulários, "change"
// e leituras de .value funcionam como antes. No celular fica a lista nativa, que é melhor de usar no toque.
const Seletor = (() => {
    const computador = matchMedia("(hover: hover) and (pointer: fine)");
    const esc = t => String(t ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const SETA = '<svg class="seletor-seta" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5"/></svg>';
    const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    let atual = null; // { sel, botao, menu }

    function fechar(devolverFoco) {
        if (!atual) return;
        const { botao, menu } = atual;
        menu.remove();
        botao.setAttribute("aria-expanded", "false");
        botao.classList.remove("aberto");
        atual = null;
        if (devolverFoco) botao.focus();
    }

    function posicionar(menu, botao) {
        const r = botao.getBoundingClientRect();
        const largura = Math.max(r.width, 220);
        menu.style.minWidth = largura + "px";
        menu.style.left = Math.max(8, Math.min(r.left, innerWidth - largura - 8)) + "px";
        const embaixo = innerHeight - r.bottom - 12, emcima = r.top - 12;
        if (embaixo >= 220 || embaixo >= emcima) { menu.style.top = (r.bottom + 6) + "px"; menu.style.bottom = ""; menu.style.maxHeight = Math.max(160, embaixo) + "px"; }
        else { menu.style.bottom = (innerHeight - r.top + 6) + "px"; menu.style.top = ""; menu.style.maxHeight = Math.max(160, emcima) + "px"; }
    }

    function escolher(sel, indice) {
        if (sel.selectedIndex !== indice) {
            sel.selectedIndex = indice;
            sel.dispatchEvent(new Event("input", { bubbles: true }));
            sel.dispatchEvent(new Event("change", { bubbles: true }));
        }
        fechar(true);
    }

    function abrir(sel, botao) {
        if (atual?.sel === sel) return fechar(true);
        fechar();
        const item = o => `<button type="button" role="option" class="seletor-item${o.selected ? " escolhido" : ""}" data-i="${o.index}"${o.disabled ? " disabled" : ""} aria-selected="${o.selected}"><span>${esc(o.textContent)}</span>${CHECK}</button>`;
        let html = "";
        for (const n of sel.children) {
            if (n.tagName === "OPTGROUP") html += `<p class="seletor-grupo">${esc(n.label)}</p>` + [...n.children].map(item).join("");
            else if (n.tagName === "OPTION" && !n.hidden) html += item(n);
        }
        const menu = document.createElement("div");
        menu.className = "seletor-menu";
        menu.setAttribute("role", "listbox");
        menu.innerHTML = html;
        document.body.appendChild(menu);
        atual = { sel, botao, menu };
        botao.setAttribute("aria-expanded", "true");
        botao.classList.add("aberto");
        posicionar(menu, botao);
        const escolhido = menu.querySelector(".escolhido") || menu.querySelector(".seletor-item:not([disabled])");
        escolhido?.focus({ preventScroll: true });
        escolhido?.scrollIntoView({ block: "nearest" });
        menu.addEventListener("click", ev => {
            const b = ev.target.closest(".seletor-item");
            if (b && !b.disabled) escolher(sel, Number(b.dataset.i));
        });
        menu.addEventListener("keydown", ev => {
            const itens = [...menu.querySelectorAll(".seletor-item:not([disabled])")];
            const i = itens.indexOf(document.activeElement);
            if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
                ev.preventDefault();
                itens[Math.max(0, Math.min(itens.length - 1, i + (ev.key === "ArrowDown" ? 1 : -1)))]?.focus();
            } else if (ev.key === "Home" || ev.key === "End") {
                ev.preventDefault();
                (ev.key === "Home" ? itens[0] : itens.at(-1))?.focus();
            } else if (ev.key === "Escape" || ev.key === "Tab") {
                ev.preventDefault(); fechar(true);
            } else if (ev.key.length === 1 && /\S/.test(ev.key)) {
                // Digitar uma letra pula para a opção que começa com ela
                const letra = ev.key.toLowerCase();
                const depois = [...itens.slice(i + 1), ...itens.slice(0, i + 1)];
                depois.find(b => b.textContent.trim().toLowerCase().startsWith(letra))?.focus();
            }
        });
    }

    function melhorar(sel) {
        // aria-hidden: select que a tela usa só por dentro (ex.: o foco do Assistente, que tem menu próprio)
        if (sel.dataset.seletor || sel.multiple || sel.size > 1 || sel.getAttribute("aria-hidden") === "true" || sel.closest("[data-nativo]")) return;
        sel.dataset.seletor = "1";
        const botao = document.createElement("button");
        botao.type = "button";
        botao.className = `seletor ${sel.className}`;
        botao.style.cssText = sel.style.cssText;
        botao.setAttribute("aria-haspopup", "listbox");
        botao.setAttribute("aria-expanded", "false");
        const nome = sel.getAttribute("aria-label") || sel.title || (sel.id && document.querySelector(`label[for="${CSS.escape(sel.id)}"]`)?.textContent) || "";
        if (nome) botao.setAttribute("aria-label", nome.trim());
        if (sel.title) botao.title = sel.title;
        botao.innerHTML = `<span class="seletor-texto"></span>${SETA}`;
        sel.insertAdjacentElement("afterend", botao);
        sel.classList.add("seletor-nativo");
        sel.tabIndex = -1;
        const atualizar = () => {
            const o = sel.options[sel.selectedIndex];
            botao.querySelector(".seletor-texto").textContent = o ? o.textContent : "";
            botao.disabled = sel.disabled;
            botao.hidden = sel.hidden; // select escondido/mostrado pela tela: o botão acompanha
            if (atual?.sel === sel && !document.body.contains(sel)) fechar();
        };
        // Quem mudar o valor pelo código (sel.value = ...) também atualiza o botão
        for (const prop of ["value", "selectedIndex"]) {
            const d = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, prop);
            Object.defineProperty(sel, prop, { configurable: true, get() { return d.get.call(this); }, set(v) { d.set.call(this, v); atualizar(); } });
        }
        sel.addEventListener("change", atualizar);
        sel.addEventListener("focus", () => botao.focus());
        new MutationObserver(atualizar).observe(sel, { childList: true, subtree: true, attributes: true, characterData: true, attributeFilter: ["disabled", "selected", "label", "hidden"] });
        botao.addEventListener("click", () => abrir(sel, botao));
        botao.addEventListener("keydown", ev => {
            if (["ArrowDown", "ArrowUp", "Enter", " "].includes(ev.key)) { ev.preventDefault(); abrir(sel, botao); }
        });
        atualizar();
    }

    function varrer(raiz) {
        if (!computador.matches) return;
        if (raiz.matches?.("select")) melhorar(raiz);
        raiz.querySelectorAll?.("select").forEach(melhorar);
    }

    function iniciar() {
        varrer(document.body);
        new MutationObserver(lista => lista.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && varrer(n)))).observe(document.body, { childList: true, subtree: true });
        document.addEventListener("pointerdown", ev => {
            if (atual && !atual.menu.contains(ev.target) && !atual.botao.contains(ev.target)) fechar();
        }, true);
        addEventListener("resize", () => fechar());
        addEventListener("scroll", ev => { if (atual && !atual.menu.contains(ev.target)) fechar(); }, true);
    }
    return { iniciar, melhorar };
})();

// Janelas (modal): o título (rótulo + h2) vira o cabeçalho na cor da marca
function cabecalhoDoModal(raiz) {
    const modais = raiz.matches?.(".modal") ? [raiz] : [...(raiz.querySelectorAll?.(".modal") || [])];
    for (const m of modais) {
        if (m.querySelector(":scope > .modal-cab")) continue;
        const primeiro = m.firstElementChild;
        if (!primeiro || !primeiro.matches(".eyebrow, h2")) continue;
        const cab = document.createElement("div");
        cab.className = "modal-cab";
        m.insertBefore(cab, primeiro);
        cab.appendChild(primeiro);
        if (primeiro.matches(".eyebrow") && cab.nextElementSibling?.matches("h2")) cab.appendChild(cab.nextElementSibling);
        m.classList.add("tem-cab");
    }
}

document.addEventListener("DOMContentLoaded", () => {
    if (document.body.dataset.pagina) Shell.montar();
    Seletor.iniciar();
    cabecalhoDoModal(document.body);
    new MutationObserver(lista => lista.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && cabecalhoDoModal(n)))).observe(document.body, { childList: true, subtree: true });
});
