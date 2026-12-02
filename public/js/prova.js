// Prova do Guia de vendas: janela de perguntas do mini-teste (por etapa) e da prova final.
// Mini-teste: correção logo depois de cada resposta. Prova final: correção só no fim.
// Depende de js/app.js, js/ui.js e js/guia-dados.js.

const Prova = (() => {
    const e = t => App.escapar(t);
    const LETRAS = ["A", "B", "C", "D", "E"];
    const ICONE_OK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7"/></svg>';
    const ICONE_X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

    const titulos = () => Object.fromEntries([...GUIA.etapas.map(et => [et.id, et.titulo]), ["objecoes-comuns", "Objeções mais comuns"], ["produto", "Números da linha"]]);

    let tela, estado, aoTerminar;

    function abrir(html) {
        fechar(true);
        tela = document.createElement("div");
        tela.className = "prova-fundo";
        tela.innerHTML = `<div class="prova" role="dialog" aria-modal="true" aria-labelledby="provaTitulo">${html}</div>`;
        document.body.appendChild(tela);
        document.body.classList.add("sem-rolagem");
        tela.addEventListener("click", clique);
        document.addEventListener("keydown", teclas);
    }

    function fechar(silencioso) {
        if (!tela) return;
        tela.remove();
        tela = null;
        document.body.classList.remove("sem-rolagem");
        document.removeEventListener("keydown", teclas);
        if (!silencioso) aoTerminar?.();
    }

    async function sair() {
        const emAndamento = estado && !estado.resultado && estado.respondidas > 0;
        if (emAndamento && !await UI.confirmar("Sair da prova? As respostas desta tentativa serão perdidas.", { textoOk: "Sair" })) return;
        estado = null;
        fechar();
    }

    function teclas(ev) {
        if (!tela) return;
        if (ev.key === "Escape") return sair();
        if (!estado || estado.resultado) return;
        // Atalhos: 1-4 ou A-D escolhem; Enter avança
        const i = "1234".indexOf(ev.key) >= 0 ? "1234".indexOf(ev.key) : "abcd".indexOf(ev.key.toLowerCase());
        if (i >= 0 && ev.key.length === 1) tela.querySelector(`[data-opcao="${i}"]:not([disabled])`)?.click();
        if (ev.key === "Enter") tela.querySelector("#provaProxima:not([disabled])")?.click();
    }

    // Começar
    async function iniciar({ tema, final = false } = {}, depois) {
        aoTerminar = depois;
        try {
            const q = await App.api("/api/treino/iniciar", { method: "POST", body: final ? { final: true } : { tema } });
            estado = { ...q, atual: 0, respondidas: 0, escolha: null, conferida: null, acertos: 0, resultado: null };
            pergunta();
        } catch (erro) { UI.erro(erro); }
    }

    const titulo = () => estado.tipo === "FINAL" ? "Prova final" : `Mini-teste · ${titulos()[estado.tema] || ""}`;

    function cabecalho() {
        const pct = (estado.atual / estado.total) * 100;
        return `<header class="prova-topo">
            <div><p class="eyebrow" id="provaTitulo">${e(titulo())}</p>
                <strong>Pergunta ${estado.atual + 1} de ${estado.total}</strong></div>
            <button class="btn-icone" type="button" data-acao="sair" aria-label="Sair da prova" title="Sair (Esc)">${ICONE_X}</button>
        </header>
        <div class="prova-barra"><span style="width:${pct}%"></span></div>`;
    }

    function pergunta() {
        const p = estado.perguntas[estado.atual];
        const final = estado.tipo === "FINAL";
        const ultima = estado.atual === estado.total - 1;
        abrir(`${cabecalho()}
            <div class="prova-corpo">
                ${final ? `<p class="prova-tema">${e(titulos()[p.tema] || "")}</p>` : ""}
                <h2 class="prova-pergunta">${e(p.texto)}</h2>
                <div class="prova-opcoes" role="radiogroup">${p.opcoes.map((o, i) => `
                    <button type="button" class="prova-opcao" data-opcao="${i}" role="radio" aria-checked="false">
                        <span class="prova-letra">${LETRAS[i]}</span><span>${e(o)}</span>
                    </button>`).join("")}</div>
                <div id="provaRetorno"></div>
            </div>
            <footer class="prova-rodape">
                <span class="fonte">${final ? "Escolha e avance. A correção sai no fim." : "Escolha uma alternativa: a correção aparece na hora."}</span>
                <button class="btn btn-primario" id="provaProxima" type="button" data-acao="proxima" disabled>${ultima ? "Ver resultado" : "Próxima"}</button>
            </footer>`);
    }

    async function escolher(i) {
        const final = estado.tipo === "FINAL";
        const botoes = tela.querySelectorAll(".prova-opcao");
        if (final) {
            // Prova final: só marca; envia ao avançar
            estado.escolha = i;
            botoes.forEach(b => { const sel = Number(b.dataset.opcao) === i; b.classList.toggle("escolhida", sel); b.setAttribute("aria-checked", String(sel)); });
            tela.querySelector("#provaProxima").disabled = false;
            return;
        }
        // Mini-teste: confere na hora
        if (estado.conferida) return;
        botoes.forEach(b => { b.disabled = true; });
        try {
            const r = await App.api("/api/treino/responder", { method: "POST", body: { sessao: estado.sessao, n: estado.atual, opcao: i } });
            estado.conferida = r;
            estado.respondidas++;
            if (r.correta) estado.acertos++;
            botoes.forEach(b => {
                const n = Number(b.dataset.opcao);
                b.classList.toggle("certa", n === r.certa);
                b.classList.toggle("errada", n === i && !r.correta);
                b.setAttribute("aria-checked", String(n === i));
            });
            tela.querySelector("#provaRetorno").innerHTML = `<div class="prova-explicacao ${r.correta ? "ok" : "nao"}" role="status">
                <strong>${r.correta ? `${ICONE_OK} Isso mesmo!` : `${ICONE_X} Não foi dessa vez.`}</strong>
                <p>${e(r.explicacao)}</p></div>`;
            const prox = tela.querySelector("#provaProxima");
            prox.disabled = false;
            prox.focus();
        } catch (erro) {
            UI.erro(erro);
            if (erro.status === 410) { estado = null; fechar(); }
            else botoes.forEach(b => { b.disabled = false; });
        }
    }

    async function proxima() {
        const botao = tela.querySelector("#provaProxima");
        botao.disabled = true;
        try {
            if (estado.tipo === "FINAL") {
                if (estado.escolha === null) return;
                await App.api("/api/treino/responder", { method: "POST", body: { sessao: estado.sessao, n: estado.atual, opcao: estado.escolha } });
                estado.respondidas++;
            }
            if (estado.atual < estado.total - 1) {
                estado.atual++;
                estado.escolha = null;
                estado.conferida = null;
                return pergunta();
            }
            estado.resultado = await App.api("/api/treino/finalizar", { method: "POST", body: { sessao: estado.sessao } });
            resultado();
        } catch (erro) {
            UI.erro(erro);
            if (erro.status === 410) { estado = null; fechar(); } else botao.disabled = false;
        }
    }

    // Resultado
    function resultado() {
        const r = estado.resultado;
        const final = r.tipo === "FINAL";
        const erradas = r.revisao.filter(x => !x.acertou);
        const t = titulos();
        const meta = final ? `Mínimo para passar: ${r.minimo.nota}%` : `Mínimo para passar: ${r.minimo.acertos} de ${r.total}`;
        const frase = r.aprovado
            ? (final ? "Você domina o passo a passo da venda." : "Etapa aprovada! Siga para a próxima.")
            : (final ? "Quase lá. Revise os pontos abaixo e tente de novo." : "Revise a etapa e tente de novo: as perguntas mudam a cada tentativa.");

        abrir(`<header class="prova-topo">
                <div><p class="eyebrow" id="provaTitulo">${e(titulo())}</p><strong>Resultado</strong></div>
                <button class="btn-icone" type="button" data-acao="sair" aria-label="Fechar">${ICONE_X}</button>
            </header>
            <div class="prova-corpo">
                <div class="prova-resultado ${r.aprovado ? "aprovado" : "reprovado"}">
                    ${r.novoSelo ? `<div class="selo-cypher grande" aria-hidden="true">${ICONE_OK}</div>` : ""}
                    <p class="eyebrow">${r.aprovado ? (r.novoSelo ? "Selo conquistado" : "Aprovado") : "Ainda não"}</p>
                    <strong class="prova-nota">${r.acertos}<small> de ${r.total}</small></strong>
                    ${final ? `<span class="prova-pct">${String(r.nota).replace(".", ",")}%</span>` : ""}
                    <p>${e(frase)}</p>
                    <span class="fonte">${e(meta)}</span>
                </div>
                ${erradas.length ? `<h3 class="prova-subtitulo">O que revisar (${erradas.length})</h3>
                    <ol class="prova-revisao">${erradas.map(x => `<li>
                        <p class="prova-tema">${e(t[x.tema] || "")}</p>
                        <strong>${e(x.texto)}</strong>
                        ${x.sua !== null ? `<p class="rev-sua">${ICONE_X} Sua resposta: ${e(x.opcoes[x.sua])}</p>` : '<p class="rev-sua">Sem resposta</p>'}
                        <p class="rev-certa">${ICONE_OK} Certa: ${e(x.opcoes[x.certa])}</p>
                        <p class="muted">${e(x.explicacao)}</p>
                        <a class="link-seta" href="#${e(x.tema)}" data-acao="rever">Rever: ${e(t[x.tema] || "etapa")}</a>
                    </li>`).join("")}</ol>` : '<p class="prova-perfeito">Nenhum erro. Perfeito!</p>'}
            </div>
            <footer class="prova-rodape">
                <button class="btn btn-ghost" type="button" data-acao="sair">Fechar</button>
                ${r.aprovado && !final ? "" : `<button class="btn ${r.aprovado ? "" : "btn-primario"}" type="button" data-acao="refazer">Tentar de novo</button>`}
                ${r.aprovado && !final ? `<button class="btn btn-primario" type="button" data-acao="seguir">Continuar</button>` : ""}
            </footer>`);
        if (r.aprovado && !final) UI.sucesso("Mini-teste aprovado!");
    }

    function clique(ev) {
        const alvo = ev.target.closest("[data-opcao], [data-acao]");
        if (!alvo) return;
        if (alvo.dataset.opcao !== undefined) return escolher(Number(alvo.dataset.opcao));
        const acao = alvo.dataset.acao;
        if (acao === "sair") return sair();
        if (acao === "proxima") return proxima();
        if (acao === "refazer") { const { tema, tipo } = estado.resultado; return iniciar(tipo === "FINAL" ? { final: true } : { tema }, aoTerminar); }
        if (acao === "seguir") { const tema = estado.resultado.tema; estado = null; fechar(); return setTimeout(() => irPara(proximaEtapa(tema)), 80); }
        if (acao === "rever") { ev.preventDefault(); const id = alvo.getAttribute("href").slice(1); estado = null; fechar(); setTimeout(() => irPara(id), 80); }
    }

    function proximaEtapa(tema) {
        const ids = [...GUIA.etapas.map(et => et.id), "objecoes-comuns", "produto", "prova-final"];
        return ids[ids.indexOf(tema) + 1] || "prova-final";
    }

    function irPara(id) {
        const alvo = document.getElementById(id);
        if (alvo) alvo.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    return { iniciar, titulos };
})();
