// Cypher Copiloto no WhatsApp Web: painel do lado direito.
// - Lê a última mensagem do cliente na conversa aberta (só lê a tela; nada é enviado sozinho).
// - Se parece uma dúvida sobre carro, já pede a resposta ao Assistente do Cypher.
// - "Colocar no chat" escreve a resposta na caixa de mensagem; quem aperta enviar é o vendedor.
// - Lê as últimas mensagens da conversa (dos dois lados) para entender perguntas de continuação
//   ("e a garantia?" depois de falar do C10).
// - Mostra se o contato já é cliente no Cypher (busca pelo nome ou telefone do contato).
// - Cartão do carro citado na conversa (preço, números e condições especiais).
// - Mensagens prontas do CRM, com o nome do cliente e o carro preenchidos.
// O WhatsApp Web muda o HTML de vez em quando: os seletores ficam todos em SELETORES.

(() => {
    if (window.__cypherCopiloto) return;
    window.__cypherCopiloto = true;

    const SELETORES = {
        conversa: "#main",
        cabecalhoNome: "#main header span[dir='auto'], #main header span[title]",
        mensagensRecebidas: ".message-in",
        mensagens: ".message-in, .message-out",
        mensagemComId: "[data-id]",
        textoMensagem: "[data-pre-plain-text], span.selectable-text, [data-testid='selectable-text'], .copyable-text span[dir]",
        caixaTexto: "#main footer div[contenteditable='true']"
    };

    // Estrutura do painel
    const painel = document.createElement("aside");
    painel.id = "cypher-copiloto";
    painel.innerHTML = `
        <header class="cc-topo">
            <span class="cc-marca"><img alt="" src="${chrome.runtime.getURL("icone-48.png")}">Copiloto</span>
            <div class="cc-lojas" data-parte="lojas" hidden role="tablist" aria-label="Loja">
                <button type="button" data-loja="leapmotor" title="Leapmotor">Leap</button>
                <button type="button" data-loja="omoda-jaecoo" title="Omoda | Jaecoo">O&amp;J</button>
            </div>
            <button type="button" class="cc-icone" data-acao="fechar" title="Esconder o painel">›</button>
        </header>
        <section class="cc-cliente" data-parte="cliente"></section>
        <div class="cc-corpo">
            <section class="cc-ultima" data-parte="ultima"></section>
            <section data-parte="resposta"></section>
            <section data-parte="carro"></section>
            <section data-parte="mensagens"></section>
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
        // Últimas mensagens dos dois lados, em ordem: cliente = "user", vendedor = "assistant"
        const todas = mensagensDe(main);
        const historico = todas.slice(-12).map((n, i) => ({
            role: ehRecebida(n) ? "user" : "assistant",
            content: textoDe(n),
            id: (n.getAttribute("data-id") || n.closest("[data-id]")?.getAttribute("data-id")) || `${contato}|${todas.length - 12 + i}`
        })).filter(m => m.content);
        let indice = -1;
        historico.forEach((m, i) => { if (m.role === "user") indice = i; });
        const ultima = indice >= 0 ? historico[indice] : null;
        return {
            contato, historico,
            texto: ultima?.content || "", id: ultima?.id || null,
            antes: indice >= 0 ? historico.slice(0, indice) : historico, // o que veio antes da última pergunta
            assinatura: historico.length ? historico[historico.length - 1].id + historico.length : ""
        };
    }

    // O WhatsApp muda o HTML: tenta primeiro as classes de balão; se não achar, usa as linhas com data-id
    // ("true_..." = enviada pelo vendedor, "false_..." = recebida do cliente)
    function mensagensDe(main) {
        const baloes = [...main.querySelectorAll(SELETORES.mensagens)];
        if (baloes.length) return baloes;
        // WhatsApp atual: cada mensagem é um bloco com data-id (ou data-testid="conv-msg-...") que tem um balão "msg-container"
        return [...main.querySelectorAll("[data-id], [data-testid^='conv-msg-']")]
            .filter(n => !n.parentElement?.closest("[data-id], [data-testid^='conv-msg-']"))
            .filter(n => n.querySelector("[data-testid='msg-container'], [data-pre-plain-text], span.selectable-text"));
    }
    function ehRecebida(n) {
        if (n.classList.contains("message-in")) return true;
        if (n.classList.contains("message-out")) return false;
        if (n.querySelector(".message-in, [data-testid='tail-in']")) return true;
        if (n.querySelector(".message-out, [data-testid='tail-out']")) return false;
        const id = n.getAttribute("data-id") || "";
        if (/^false_/.test(id)) return true;
        if (/^true_/.test(id)) return false;
        // Sem marcação: o balão do cliente fica à esquerda e o do vendedor à direita
        const balao = n.querySelector("[data-testid='msg-container']") || n;
        const main = document.querySelector(SELETORES.conversa);
        const r = balao.getBoundingClientRect(), m = main?.getBoundingClientRect();
        if (!m || !r.width) return true;
        return (r.left - m.left) < (m.right - r.right);
    }
    const ehHora = t => /^\d{1,2}:\d{2}(\s?[ap]\.?m\.?)?$/i.test(t);
    function textoDe(no) {
        let partes = [...no.querySelectorAll(SELETORES.textoMensagem)].map(s => s.innerText.trim()).filter(t => t && !ehHora(t));
        if (!partes.length) {
            // Último recurso: o maior texto do balão que não seja só a hora
            partes = [...no.querySelectorAll("span[dir], div[dir]")].map(s => s.innerText.trim()).filter(t => t && !ehHora(t));
        }
        return partes.sort((a, b) => b.length - a.length)[0] || "";
    }

    // Diagnóstico sem texto das mensagens: só a estrutura, para ajustar a leitura quando o WhatsApp muda
    function diagnostico() {
        const main = document.querySelector(SELETORES.conversa);
        const conta = sel => { try { return document.querySelectorAll(sel).length; } catch { return "erro"; } };
        const linhas = [
            `Cypher Copiloto ${chrome.runtime.getManifest().version}`,
            `#main: ${main ? "sim" : "não"}`,
            ...[".message-in", ".message-out", "[data-id]", "[data-pre-plain-text]", "span.selectable-text", "[data-testid='selectable-text']", "[role='row']", "#main footer div[contenteditable='true']"]
                .map(sel => `${sel}: ${conta(sel)}`),
            `lidas pelo painel: ${main ? lerConversa()?.historico.length : 0} (cliente: ${main ? lerConversa()?.historico.filter(m => m.role === "user").length : 0})`
        ];
        const estrutura = (n, nivel) => {
            if (!n || nivel > 7) return "";
            const attrs = [...n.attributes].filter(a => a.name !== "style").map(a => a.name === "class" || a.name === "data-testid" || a.name === "role" || a.name === "dir" ? `${a.name}="${a.value.slice(0, 60)}"` : a.name === "data-id" ? `data-id="${a.value.replace(/[0-9A-F]{6,}/gi, "#").slice(0, 30)}"` : a.name).join(" ");
            return `${"  ".repeat(nivel)}<${n.tagName.toLowerCase()} ${attrs}>\n` + [...n.children].slice(0, 6).map(f => estrutura(f, nivel + 1)).join("");
        };
        const exemplo = main && ([...main.querySelectorAll("[data-id]")].pop() || [...main.querySelectorAll("[role='row']")].pop());
        if (exemplo) linhas.push("", "Estrutura da última mensagem (sem o texto):", estrutura(exemplo, 0));
        return linhas.join("\n");
    }
    const paraHistorico = lista => lista.slice(-6).map(m => ({ role: m.role, content: m.content.slice(0, 500) }));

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
            clienteAtual = achado || null;
            detalheAtual = null;
            if (achado) api(`/api/customers/${achado.customer.id}`).then(d => { if (contato === contatoAtual) { detalheAtual = d; mostrarMensagens(); } }).catch(() => {});
            mostrarMensagens();
            const nome = achado?.customer?.name || contato;
            const faixa = el("div", "cc-faixa");
            const inicial = el("span", "cc-inicial", (nome.match(/[A-Za-zÀ-ÿ0-9]/) || ["?"])[0].toUpperCase());
            const info = el("div", "cc-faixa-info");
            info.append(el("strong", null, nome));
            const botao = el("a", "cc-mini");
            botao.target = "_blank";
            botao.rel = "noopener";
            if (achado) {
                const c = achado.customer;
                info.append(el("span", null, [achado.modelName, achado.owner?.name ? `com ${achado.owner.name.split(" ")[0]}` : ""].filter(Boolean).join(" · ") || "Cliente no Cypher"));
                botao.href = `${servidor}/cliente.html?id=${c.id}`;
                botao.textContent = "Ficha ↗";
            } else {
                faixa.classList.add("cc-faixa-novo");
                info.append(el("span", null, "Ainda não está no Cypher"));
                botao.href = `${servidor}/clientes.html?novo=1`;
                botao.textContent = "Cadastrar";
            }
            faixa.append(inicial, info, botao);
            destino.append(faixa);
        } catch (erro) {
            if (erro.status === 401) avisoEntrar(destino);
        }
    }

    // Catálogo e condições especiais da loja (guardados até trocar de loja)
    const cacheLoja = {};
    async function dadosDaLoja() {
        const { loja, usuario } = await config();
        const chave = loja || usuario?.store || "leapmotor";
        if (!cacheLoja[chave]) {
            cacheLoja[chave] = Promise.all([
                api("/api/models?own=true"),
                api("/api/condicoes").catch(() => ({ condicoes: [] })),
                api("/api/crm/meta").catch(() => ({}))
            ]).then(([modelos, cond, meta]) => ({ modelos, condicoes: cond.condicoes || [], marca: meta.marca || "" }))
              .catch(erro => { delete cacheLoja[chave]; throw erro; });
        }
        return cacheLoja[chave];
    }

    // Carro citado: "B10", "C10", "E5"... pelo nome; os que começam com número ("5 SHS-H", "7") só com a marca ("Jaecoo 5")
    const semAcento = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    function padraoDoModelo(m) {
        const nome = semAcento(m.name).split(" ")[0].replace(/[^a-z0-9]/g, "");
        const marca = semAcento(m.brand?.name);
        const escapar = t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        if (/^[a-z]/.test(nome)) return new RegExp(`\\b${escapar(nome)}\\b`, "i");
        return new RegExp(`\\b${escapar(marca)}\\s*${escapar(nome)}\\b`, "i");
    }
    async function mostrarCarro(historico) {
        const destino = parte("carro");
        let dados;
        try { dados = await dadosDaLoja(); } catch { destino.replaceChildren(); return; }
        // A citação mais recente vence (de trás para frente)
        let achado = null;
        for (const msg of [...historico].reverse()) {
            const texto = semAcento(msg.content);
            achado = dados.modelos.find(m => padraoDoModelo(m).test(texto));
            if (achado) break;
        }
        if (!achado) { destino.replaceChildren(); return; }
        if (destino.dataset.slug === achado.slug && destino.childElementCount) return;
        destino.dataset.slug = achado.slug;
        const { servidor } = await config();
        const h = achado.highlights || {};
        const blocos = [
            achado.priceFrom ? { valor: moeda(achado.priceFrom), legenda: "a partir de", texto: `a partir de ${moeda(achado.priceFrom)}` } : null,
            h.autonomia != null ? { valor: `${h.autonomia} km`, legenda: `autonomia ${h.autonomiaCiclo || ""}`.trim(), texto: `${h.autonomia} km elétricos (${h.autonomiaCiclo})` }
                : h.consumo != null ? { valor: `${String(h.consumo).replace(".", ",")} km/l`, legenda: "cidade (Inmetro)", texto: `${String(h.consumo).replace(".", ",")} km/l na cidade (Inmetro)` } : null,
            h.potencia != null ? { valor: `${h.potencia} cv`, legenda: "potência", texto: `${h.potencia} cv` } : null
        ].filter(Boolean);
        const numeros = blocos.map(b => b.texto);
        const condicoes = dados.condicoes.filter(c => c.modelSlug === achado.slug && c.price != null && !c.expired);
        const rotulos = { PCD: "PCD", TAXI_APP: "Táxi e aplicativo", EMPRESA: "Empresa (CNPJ)" };

        const c = el("article", "cc-cartao cc-carro");
        c.append(el("p", "cc-rotulo", "Carro na conversa"), el("strong", "cc-carro-nome", achado.fullName));
        if (achado.soldInBrazil === false) c.append(el("p", "cc-alerta", "Só referência: não é vendido no Brasil."));
        if (blocos.length) {
            const grade = el("div", "cc-numeros");
            blocos.forEach(b => { const d = el("div", "cc-numero"); d.append(el("strong", null, b.valor), el("span", null, b.legenda)); grade.append(d); });
            c.append(grade);
        }
        if (condicoes.length) {
            const lista = el("ul", "cc-carro-condicoes");
            condicoes.forEach(x => lista.append(el("li", null, `${rotulos[x.audience] || x.title || "Condição"}: ${moeda(x.price)}${x.versionName ? ` (${x.versionName})` : ""}${x.confirmed ? "" : " · a confirmar"}`)));
            c.append(el("p", "cc-rotulo", "Condições especiais"), lista);
        }
        const resumo = `*${achado.fullName}*${numeros.length ? `\n${numeros.join("\n")}` : ""}`;
        const acoes = el("div", "cc-acoes");
        const usar = el("button", "cc-btn", "Mandar resumo");
        usar.type = "button";
        usar.addEventListener("click", () => colocarNaConversa(resumo));
        const ficha = el("a", "cc-btn cc-btn-sec cc-btn-curto", "Ficha ↗");
        ficha.href = `${servidor}/veiculo.html?m=${encodeURIComponent(achado.slug)}`;
        ficha.target = "_blank";
        ficha.rel = "noopener";
        acoes.append(usar, ficha);
        c.append(acoes);
        destino.replaceChildren(c);
    }
    const moeda = v => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

    // Mensagens prontas (os mesmos modelos da ficha do cliente no Cypher)
    let clienteAtual = null;
    let detalheAtual = null;
    let mensagemEscolhida = null;
    const MODELOS_MSG = [
        { id: "primeiro", rotulo: "Primeiro contato", texto: "Olá, {cliente}! Aqui é {vendedor}, do time {marca}. Obrigado pelo interesse{no modelo}. Posso te mandar a ficha completa e os valores? Qual o melhor horário para conversarmos?" },
        { id: "convite", rotulo: "Convidar para test drive", texto: "Oi, {cliente}! Que tal sentir{o modelo} na prática? Tenho horários para test drive esta semana, sem compromisso. Qual dia fica melhor para você?" },
        { id: "confirmar", rotulo: "Confirmar test drive", precisa: "testDrive", texto: "Oi, {cliente}! Confirmando seu test drive{do modelo} {data}. Traga sua CNH. Se tiver algum imprevisto, me avise por aqui. Até lá!" },
        { id: "pos-test", rotulo: "Depois do test drive", texto: "Oi, {cliente}! O que achou{do modelo}? Se ficou alguma dúvida sobre autonomia, recarga ou valores, me chama que eu explico. Posso montar uma simulação para você?" },
        { id: "proposta", rotulo: "Enviar a simulação", precisa: "proposta", texto: "Olá, {cliente}! Aqui está a sua simulação do {veiculo}, válida até {validade}:\n{link}" },
        { id: "vencendo", rotulo: "Simulação vencendo", precisa: "proposta", texto: "Oi, {cliente}! Passando para lembrar que a sua simulação do {veiculo} vale até {validade}. Quer que eu segure essas condições para você?\n{link}" },
        { id: "retomar", rotulo: "Retomar contato", texto: "Oi, {cliente}, tudo bem? Faz alguns dias que conversamos{sobre o modelo}. Ainda está pensando na troca? Se quiser, te mando as condições deste mês." },
        { id: "pos-venda", rotulo: "Pós-venda", texto: "{cliente}, parabéns pelo seu {modelo ou carro novo}! Obrigado pela confiança. Qualquer dúvida sobre recarga, aplicativo ou revisões, é só me chamar por aqui." }
    ];
    function preencher(texto, x) {
        const modelo = x.modelo || "";
        return texto
            .replace("{no modelo}", modelo ? ` no ${modelo}` : "")
            .replace("{o modelo}", modelo ? ` o ${modelo}` : " o carro")
            .replace("{do modelo}", modelo ? ` do ${modelo}` : "")
            .replace("{sobre o modelo}", modelo ? ` sobre o ${modelo}` : "")
            .replace("{modelo ou carro novo}", modelo || "carro novo")
            .replace("{cliente}", x.cliente || "").replace("{vendedor}", x.vendedor || "").replace("{marca}", x.marca || "")
            .replace("{veiculo}", x.veiculo || "").replace("{validade}", x.validade || "").replace("{link}", x.link || "").replace("{data}", x.data || "")
            .replace(/\s+([!?.,])/g, "$1");
    }
    function sugerirModelo(d, disponiveis) {
        const tem = id => disponiveis.some(t => t.id === id);
        if (d.stage === "GANHO") return "pos-venda";
        if (d.testDrive && tem("confirmar")) return "confirmar";
        if (d.proposal && tem("vencendo") && new Date(d.proposal.validUntil) - Date.now() < 2 * 86400000) return "vencendo";
        if (d.proposal && tem("proposta") && d.stage === "NEGOCIACAO") return "proposta";
        if (d.stage === "TEST_DRIVE") return "pos-test";
        if (!d.stage || d.stage === "NOVO") return "primeiro";
        if ((d.daysInStage || 0) >= 3) return "retomar";
        return "convite";
    }
    // "hoje às 10:00", "amanhã às 10:00" ou "na terça (09/12) às 10:00"
    function dataDoTestDrive(iso) {
        const d = new Date(iso);
        const hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
        const dias = Math.round((new Date(d.toDateString()) - new Date(new Date().toDateString())) / 86400000);
        if (dias === 0) return `hoje às ${hora}`;
        if (dias === 1) return `amanhã às ${hora}`;
        const semana = d.toLocaleDateString("pt-BR", { weekday: "long" }).replace("-feira", "");
        return `${/^(sábado|domingo)/.test(semana) ? "no" : "na"} ${semana} (${d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}) às ${hora}`;
    }

    async function mostrarMensagens() {
        const destino = parte("mensagens");
        if (!contatoAtual) { destino.replaceChildren(); return; }
        const { usuario, servidor } = await config();
        let marca = "";
        try { marca = (await dadosDaLoja()).marca; } catch { /* sem marca */ }
        const c = clienteAtual;
        const proposta = detalheAtual?.proposals?.find(p => ["ENVIADA", "INTERESSE"].includes(p.status) && !p.expired) || null;
        const td = c?.nextTask?.kind === "TEST_DRIVE" ? c.nextTask : null;
        const carro = parte("carro").dataset.slug && parte("carro").childElementCount ? parte("carro").querySelector(".cc-carro-nome")?.textContent : null;
        const nomeModelo = (c?.modelName || carro || "").replace(new RegExp(`^(${marca.split(" / ").join("|") || "-"})\\s+`), "");
        const dados = { stage: c?.stage, daysInStage: c?.daysInStage, proposal: proposta, testDrive: td };
        const quando = td ? dataDoTestDrive(td.dueAt) : "";
        const vars = {
            cliente: (c?.customer?.name || contatoAtual).split(" ")[0], vendedor: (usuario?.name || "").split(" ")[0], marca,
            modelo: nomeModelo, veiculo: proposta?.vehicle, validade: proposta ? new Date(proposta.validUntil).toLocaleDateString("pt-BR") : "",
            link: proposta ? servidor + proposta.url : "", data: quando
        };
        const disponiveis = MODELOS_MSG.filter(t => !t.precisa || (t.precisa === "proposta" ? proposta : td));
        if (!disponiveis.some(t => t.id === mensagemEscolhida)) mensagemEscolhida = sugerirModelo(dados, disponiveis);

        const caixa = el("details", "cc-mensagens");
        caixa.open = destino.querySelector("details")?.open ?? false;
        const titulo = el("summary", null, "Mensagens prontas");
        titulo.append(el("span", "cc-dica", MODELOS_MSG.find(t => t.id === mensagemEscolhida)?.rotulo || ""));
        const chips = el("div", "cc-chips");
        disponiveis.forEach(t => {
            const b = el("button", `cc-chip${t.id === mensagemEscolhida ? " cc-ativa" : ""}`, t.rotulo);
            b.type = "button";
            b.addEventListener("click", () => { mensagemEscolhida = t.id; mostrarMensagens(); });
            chips.append(b);
        });
        const modelo = MODELOS_MSG.find(t => t.id === mensagemEscolhida);
        caixa.append(titulo, chips, cartao(modelo.rotulo, preencher(modelo.texto, vars)));
        destino.replaceChildren(caixa);
    }

    // Resposta sugerida
    function cartao(titulo, texto, aviso, principal) {
        const c = el("article", principal ? "cc-cartao cc-principal" : "cc-cartao");
        c.append(el("p", "cc-rotulo", titulo));
        if (aviso) c.append(el("p", "cc-alerta", aviso));
        const corpo = el("p", "cc-texto");
        // *negrito* do WhatsApp aparece em negrito também no painel
        String(texto).split(/(\*[^*\n]+\*)/g).forEach(pedaco => {
            corpo.append(/^\*[^*\n]+\*$/.test(pedaco) ? el("strong", null, pedaco.slice(1, -1)) : document.createTextNode(pedaco));
        });
        const acoes = el("div", "cc-acoes");
        const usar = el("button", "cc-btn", "Colocar no chat");
        usar.type = "button";
        usar.addEventListener("click", () => colocarNaConversa(texto));
        const copiar = el("button", "cc-btn cc-btn-sec cc-btn-curto", "Copiar");
        copiar.type = "button";
        copiar.addEventListener("click", () => copiarTexto(texto));
        acoes.append(usar, copiar);
        c.append(corpo, acoes);
        return c;
    }

    async function sugerir(pergunta, historico = []) {
        const destino = parte("resposta");
        const n = ++pedido;
        destino.replaceChildren(el("p", "cc-carregando", "Procurando a resposta…"));
        try {
            const r = await api("/api/assistant", { method: "POST", body: { question: Copiloto.limparPergunta(pergunta), history: paraHistorico(historico) } });
            if (n !== pedido) return;
            const s = Copiloto.sugestoes(r);
            destino.replaceChildren();
            if (s.pronta) {
                if (s.frase) destino.append(cartao("Sugestão de resposta", s.frase, null, true));
                if (s.texto && s.frase) {
                    const mais = el("details", "cc-mais");
                    mais.append(el("summary", null, "Ver resposta completa"), cartao("Resposta completa", s.texto));
                    destino.append(mais);
                } else if (s.texto) destino.append(cartao("Sugestão de resposta", s.texto, null, true));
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

    function mostrarUltima(texto, antes) {
        const destino = parte("ultima");
        destino.replaceChildren();
        if (!texto) return;
        destino.append(el("p", "cc-rotulo", "O cliente disse"), el("p", "cc-balao", texto));
        if (!Copiloto.pareceDuvida(texto)) {
            const b = el("button", "cc-link-btn", "Sugerir uma resposta →");
            b.type = "button";
            b.addEventListener("click", () => sugerir(texto, antes));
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
        if (campo.value.trim()) sugerir(campo.value, lerConversa()?.historico || []);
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
    let assinaturaAtual = null;
    async function atualizar() {
        const c = lerConversa();
        if (!c) {
            contatoAtual = null; ultimaId = null; assinaturaAtual = null; clienteAtual = null; detalheAtual = null;
            ["cliente", "carro", "mensagens"].forEach(n => parte(n).replaceChildren());
            parte("ultima").replaceChildren(el("p", "cc-vazio", "Abra uma conversa. Quando o cliente perguntar sobre um carro, a resposta aparece aqui."));
            parte("resposta").replaceChildren();
            return;
        }
        if (c.contato !== contatoAtual) {
            contatoAtual = c.contato;
            ultimaId = null; assinaturaAtual = null; clienteAtual = null; detalheAtual = null; mensagemEscolhida = null;
            ["ultima", "resposta", "carro", "mensagens"].forEach(n => parte(n).replaceChildren());
            const { logado } = await config();
            if (!logado) { parte("ultima").replaceChildren(); return avisoEntrar(parte("resposta")); }
            mostrarCliente(c.contato);
        }
        if (!c.historico.length) {
            if (!parte("ultima").querySelector(".cc-diag")) {
                const aviso = el("div", "cc-diag");
                aviso.append(el("p", "cc-aviso", "Não consegui ler as mensagens desta conversa. O WhatsApp pode ter mudado: copie o diagnóstico (não leva o texto das mensagens) e mande para o suporte do Cypher."));
                const b = el("button", "cc-btn cc-btn-sec", "Copiar diagnóstico");
                b.type = "button";
                b.addEventListener("click", async () => {
                    try { await navigator.clipboard.writeText(diagnostico()); b.textContent = "Copiado ✓"; }
                    catch { b.textContent = "Não deu para copiar"; }
                });
                aviso.append(b);
                parte("ultima").replaceChildren(aviso);
            }
            return;
        }
        if (c.assinatura !== assinaturaAtual) {
            assinaturaAtual = c.assinatura;
            await mostrarCarro(c.historico);
            mostrarMensagens();
        }
        if (c.id && c.id !== ultimaId) {
            ultimaId = c.id;
            mostrarUltima(c.texto, c.antes);
            if (Copiloto.pareceDuvida(c.texto)) sugerir(c.texto, c.antes);
        }
    }

    let espera;
    new MutationObserver(() => { clearTimeout(espera); espera = setTimeout(atualizar, 500); })
        .observe(document.body, { childList: true, subtree: true });
    chrome.storage.onChanged.addListener(() => { contatoAtual = null; parte("carro").dataset.slug = ""; aplicarLoja(); atualizar(); });
    atualizar();
})();
