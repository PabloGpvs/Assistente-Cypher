// Cypher Copiloto no WhatsApp Web: painel do lado direito.
// - Lê a última mensagem do cliente na conversa aberta (só lê a tela; nada é enviado sozinho).
// - Se parece uma dúvida sobre carro, já pede a resposta ao Assistente do Cypher.
// - "Colocar na conversa" escreve a resposta na caixa de mensagem; quem aperta enviar é o vendedor.
// - Mostra se o contato já é cliente no Cypher (busca pelo nome ou telefone do contato).
// O WhatsApp Web muda o HTML de vez em quando: os seletores ficam todos em SELETORES.

(() => {
    if (window.__cypherCopiloto) return;
    window.__cypherCopiloto = true;

    const SELETORES = {
        conversa: "#main",
        cabecalhoNome: "#main header span[dir='auto'], #main header span[title]",
        mensagensRecebidas: ".message-in",
        textoMensagem: "span.selectable-text, .copyable-text span[dir]",
        caixaTexto: "#main footer div[contenteditable='true']"
    };

    // Estrutura do painel
    const painel = document.createElement("aside");
    painel.id = "cypher-copiloto";
    painel.innerHTML = `
        <header class="cc-topo">
            <span class="cc-marca"><img alt="" src="${chrome.runtime.getURL("icone-48.png")}">Cypher Copiloto</span>
            <button type="button" class="cc-icone" data-acao="fechar" title="Esconder o painel">›</button>
        </header>
        <div class="cc-lojas" data-parte="lojas" hidden role="tablist" aria-label="Loja">
            <button type="button" data-loja="leapmotor">Leapmotor</button>
            <button type="button" data-loja="omoda-jaecoo">Omoda | Jaecoo</button>
        </div>
        <div class="cc-corpo">
            <section class="cc-cliente" data-parte="cliente"></section>
            <section class="cc-ultima" data-parte="ultima"></section>
            <section data-parte="resposta"></section>
            <form class="cc-pergunta" data-parte="pergunta">
                <label for="cc-campo">Perguntar outra coisa</label>
                <textarea id="cc-campo" rows="2" placeholder="Ex.: garantia da bateria do C10"></textarea>
                <button type="submit" class="cc-btn cc-btn-sec">Sugerir resposta</button>
            </form>
        </div>`;
    const aba = document.createElement("button");
    aba.id = "cypher-copiloto-aba";
    aba.type = "button";
    aba.title = "Mostrar o Cypher Copiloto";
    aba.innerHTML = `<img alt="Cypher" src="${chrome.runtime.getURL("icone-48.png")}">`;
    document.body.append(painel, aba);

    const parte = nome => painel.querySelector(`[data-parte="${nome}"]`);
    const el = (tag, classe, texto) => { const n = document.createElement(tag); if (classe) n.className = classe; if (texto != null) n.textContent = texto; return n; };

    function abrir(aberto) {
        document.documentElement.classList.toggle("cypher-aberto", aberto);
        try { localStorage.setItem("cypher-copiloto-fechado", aberto ? "" : "1"); } catch { /* ok */ }
    }
    abrir(!localStorage.getItem("cypher-copiloto-fechado"));
    painel.querySelector('[data-acao="fechar"]').addEventListener("click", () => abrir(false));
    aba.addEventListener("click", () => abrir(true));

    // Fala com o Cypher pelo background (onde fica o login)
    function api(caminho, opcoes) {
        return new Promise((resolve, reject) => {
            chrome.runtime.sendMessage({ tipo: "api", caminho, opcoes }, r => {
                if (chrome.runtime.lastError) return reject(new Error("Recarregue a página do WhatsApp (a extensão foi atualizada)."));
                if (r?.ok) resolve(r.dados); else { const e = new Error(r?.erro || "Erro no Cypher."); e.status = r?.status; reject(e); }
            });
        });
    }
    const config = () => new Promise(resolve => chrome.runtime.sendMessage({ tipo: "config" }, r => resolve(r || {})));

    function avisoEntrar(destino) {
        destino.replaceChildren(el("p", "cc-aviso", "Entre no Cypher para ver as respostas."));
        const b = el("button", "cc-btn", "Entrar no Cypher");
        b.type = "button";
        b.addEventListener("click", () => chrome.runtime.sendMessage({ tipo: "abrirEntrar" }));
        destino.append(b);
    }

    // Leitura da conversa aberta
    let contatoAtual = null;
    let ultimaId = null;
    let pedido = 0;

    function lerConversa() {
        const main = document.querySelector(SELETORES.conversa);
        if (!main) return null;
        // Nome do contato: o primeiro texto do cabeçalho que não é botão nem status ("Informações de contato", "online"...)
        const naoENome = /informa|contato|contact|perfil|profile|clique|click|online|digitando|typing|visto|last seen|gravando|recording/i;
        const contato = [...main.querySelectorAll(SELETORES.cabecalhoNome)]
            .map(n => (n.getAttribute("title") || n.textContent || "").trim())
            .find(t => t && !naoENome.test(t)) || "";
        const recebidas = main.querySelectorAll(SELETORES.mensagensRecebidas);
        const ultima = recebidas[recebidas.length - 1];
        let texto = "";
        let id = null;
        if (ultima) {
            const partes = [...ultima.querySelectorAll(SELETORES.textoMensagem)].map(s => s.innerText.trim()).filter(Boolean);
            texto = partes.sort((a, b) => b.length - a.length)[0] || "";
            id = ultima.closest("[data-id]")?.getAttribute("data-id") || `${contato}|${recebidas.length}|${texto}`;
        }
        return { contato, texto, id };
    }

    // Cliente no Cypher (pelo telefone, se o contato não estiver salvo, ou pelo nome)
    async function mostrarCliente(contato) {
        const destino = parte("cliente");
        destino.replaceChildren();
        if (!contato) return;
        const digitos = contato.replace(/\D/g, "");
        const busca = digitos.length >= 8 ? digitos.replace(/^55(?=\d{10,11}$)/, "") : contato;
        try {
            const lista = await api(`/api/crm/funil?${new URLSearchParams({ q: busca, dias: 365 })}`);
            if (contato !== contatoAtual) return;
            const { servidor } = await config();
            const achado = lista.find(o => o.customer?.id);
            if (achado) {
                const c = achado.customer;
                const link = el("a", "cc-cliente-link");
                link.href = `${servidor}/cliente.html?id=${c.id}`;
                link.target = "_blank";
                link.rel = "noopener";
                link.append(el("strong", null, c.name), el("span", null, [achado.modelName, achado.owner?.name ? `com ${achado.owner.name.split(" ")[0]}` : ""].filter(Boolean).join(" · ") || "Abrir ficha"));
                destino.append(el("p", "cc-rotulo", "Cliente no Cypher"), link);
            } else {
                const novo = el("a", "cc-link", "Cadastrar no Cypher ↗");
                novo.href = `${servidor}/clientes.html?novo=1`;
                novo.target = "_blank";
                novo.rel = "noopener";
                const p = el("p", "cc-nota", `${contato} ainda não está no Cypher. `);
                p.append(novo);
                destino.append(p);
            }
        } catch (erro) {
            if (erro.status === 401) avisoEntrar(destino);
        }
    }

    // Resposta sugerida
    function cartao(titulo, texto, aviso) {
        const c = el("article", "cc-cartao");
        c.append(el("p", "cc-rotulo", titulo));
        if (aviso) c.append(el("p", "cc-alerta", aviso));
        const corpo = el("p", "cc-texto");
        // *negrito* do WhatsApp aparece em negrito também no painel
        String(texto).split(/(\*[^*\n]+\*)/g).forEach(pedaco => {
            corpo.append(/^\*[^*\n]+\*$/.test(pedaco) ? el("strong", null, pedaco.slice(1, -1)) : document.createTextNode(pedaco));
        });
        const acoes = el("div", "cc-acoes");
        const usar = el("button", "cc-btn", "Colocar na conversa");
        usar.type = "button";
        usar.addEventListener("click", () => colocarNaConversa(texto));
        const copiar = el("button", "cc-btn cc-btn-sec", "Copiar");
        copiar.type = "button";
        copiar.addEventListener("click", () => copiarTexto(texto));
        acoes.append(usar, copiar);
        c.append(corpo, acoes);
        return c;
    }

    async function sugerir(pergunta) {
        const destino = parte("resposta");
        const n = ++pedido;
        destino.replaceChildren(el("p", "cc-carregando", "Procurando a resposta no Cypher…"));
        try {
            const r = await api("/api/assistant", { method: "POST", body: { question: Copiloto.limparPergunta(pergunta) } });
            if (n !== pedido) return;
            const s = Copiloto.sugestoes(r);
            destino.replaceChildren();
            if (s.pronta) {
                if (s.frase) destino.append(cartao("Para mandar ao cliente", s.frase));
                if (s.texto) destino.append(cartao(s.frase ? "Resposta completa" : "Para mandar ao cliente", s.texto));
            } else if (s.trechos.length) {
                destino.append(el("p", "cc-alerta", "Sem resposta pronta para essa pergunta. Trechos mais próximos da base: confira antes de mandar."));
                s.trechos.forEach(t => destino.append(cartao(t.titulo || "Trecho da base", t.texto, t.status && t.status !== "OFICIAL" ? "Dado ainda não confirmado: confira antes." : null)));
            } else {
                destino.append(el("p", "cc-aviso", "O Cypher não encontrou nada sobre isso na base."));
            }
            if (s.fontes.length) destino.append(el("p", "cc-fonte", `Fontes: ${[...new Set(s.fontes)].join(" · ")}`));
        } catch (erro) {
            if (n !== pedido) return;
            if (erro.status === 401) avisoEntrar(destino);
            else destino.replaceChildren(el("p", "cc-alerta", erro.message));
        }
    }

    function mostrarUltima(texto) {
        const destino = parte("ultima");
        destino.replaceChildren();
        if (!texto) return;
        destino.append(el("p", "cc-rotulo", "Última mensagem do cliente"), el("p", "cc-citacao", texto));
        if (!Copiloto.pareceDuvida(texto)) {
            const b = el("button", "cc-btn cc-btn-sec", "Sugerir resposta para esta mensagem");
            b.type = "button";
            b.addEventListener("click", () => sugerir(texto));
            destino.append(b);
        }
    }

    // Escreve na caixa de mensagem do WhatsApp (sem enviar)
    function colocarNaConversa(texto) {
        const caixa = document.querySelector(SELETORES.caixaTexto);
        if (!caixa) return copiarTexto(texto, "Abra uma conversa para colocar o texto. Copiei para você colar.");
        caixa.focus();
        let ok = false;
        try { ok = document.execCommand("insertText", false, texto); } catch { ok = false; }
        if (!ok) copiarTexto(texto, "Não consegui escrever na conversa. Copiei: cole com Ctrl+V.");
        else aviso("Texto na conversa. Revise e aperte enviar.");
    }

    async function copiarTexto(texto, mensagem) {
        try { await navigator.clipboard.writeText(texto); aviso(mensagem || "Copiado. Cole com Ctrl+V."); }
        catch { aviso("Não consegui copiar. Selecione o texto no painel."); }
    }

    let tempoAviso;
    function aviso(texto) {
        let a = painel.querySelector(".cc-toast");
        if (!a) { a = el("div", "cc-toast"); painel.append(a); }
        a.textContent = texto;
        a.classList.add("cc-visivel");
        clearTimeout(tempoAviso);
        tempoAviso = setTimeout(() => a.classList.remove("cc-visivel"), 3200);
    }

    parte("pergunta").addEventListener("submit", ev => {
        ev.preventDefault();
        const campo = painel.querySelector("#cc-campo");
        if (campo.value.trim()) sugerir(campo.value);
    });
    painel.querySelector("#cc-campo").addEventListener("keydown", ev => {
        if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); parte("pergunta").requestSubmit(); }
    });

    // Cores da loja de quem entrou (Leapmotor ou Omoda | Jaecoo).
    // ADMIN e diretor trocam de loja ali mesmo, pelas abas embaixo do topo do painel.
    async function aplicarLoja() {
        const { loja, usuario, logado } = await config();
        const atual = loja || usuario?.store || "leapmotor";
        painel.dataset.loja = atual;
        aba.dataset.loja = atual;
        const abas = parte("lojas");
        abas.hidden = !(logado && ["ADMIN", "DIRETOR"].includes(usuario?.role));
        abas.querySelectorAll("[data-loja]").forEach(b => {
            b.classList.toggle("cc-ativa", b.dataset.loja === atual);
            b.setAttribute("aria-selected", b.dataset.loja === atual);
        });
    }
    parte("lojas").addEventListener("click", ev => {
        const b = ev.target.closest("[data-loja]");
        if (b && !b.classList.contains("cc-ativa")) chrome.storage.local.set({ loja: b.dataset.loja }); // o painel recarrega pelo storage.onChanged
    });
    aplicarLoja();

    // Acompanha a tela: trocou de conversa ou chegou mensagem nova do cliente
    async function atualizar() {
        const c = lerConversa();
        if (!c) {
            contatoAtual = null; ultimaId = null;
            parte("cliente").replaceChildren();
            parte("ultima").replaceChildren(el("p", "cc-aviso", "Abra uma conversa: quando o cliente perguntar sobre um carro, a resposta aparece aqui."));
            parte("resposta").replaceChildren();
            return;
        }
        if (c.contato !== contatoAtual) {
            contatoAtual = c.contato;
            ultimaId = null;
            parte("resposta").replaceChildren();
            const { logado } = await config();
            if (!logado) { parte("ultima").replaceChildren(); return avisoEntrar(parte("resposta")); }
            mostrarCliente(c.contato);
        }
        if (c.id && c.id !== ultimaId) {
            ultimaId = c.id;
            mostrarUltima(c.texto);
            if (Copiloto.pareceDuvida(c.texto)) sugerir(c.texto);
        }
    }

    let espera;
    new MutationObserver(() => { clearTimeout(espera); espera = setTimeout(atualizar, 500); })
        .observe(document.body, { childList: true, subtree: true });
    chrome.storage.onChanged.addListener(() => { contatoAtual = null; aplicarLoja(); atualizar(); });
    atualizar();
})();
