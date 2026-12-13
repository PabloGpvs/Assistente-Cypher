// Cypher Copiloto no WhatsApp Web: painel do lado direito.
// - Lê a última mensagem do cliente na conversa aberta (só lê a tela; nada é enviado sozinho).
// - Se parece uma dúvida sobre carro, já pede a resposta ao Assistente do Cypher.
// - "Colocar no chat" escreve a resposta na caixa de mensagem; quem aperta enviar é o vendedor.
// - Lê as últimas mensagens da conversa (dos dois lados) para entender perguntas de continuação
//   ("e a garantia?" depois de falar do C10).
// - Carro citado na conversa: uma linha discreta em cima da caixa de pergunta (abre para ver números e condições).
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
            <button type="button" class="cc-icone" data-acao="fechar" title="Esconder o painel" aria-label="Esconder o painel"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 6l6 6-6 6"/></svg></button>
        </header>
        <div class="cc-atualizar" data-parte="atualizar" hidden></div>
        <div class="cc-corpo">
            <section class="cc-ultima" data-parte="ultima"></section>
            <section data-parte="resposta"></section>
            <div class="cc-rodape">
                <section data-parte="carro"></section>
                <section data-parte="duvida"></section>
                <form class="cc-pergunta" data-parte="pergunta">
                    <label for="cc-campo" class="cc-oculto">Tirar uma dúvida com o Cypher</label>
                    <textarea id="cc-campo" rows="2" placeholder="Bateu uma dúvida ou faltou alguma informação? Pergunte aqui"></textarea>
                    <button type="submit" class="cc-btn cc-btn-sec">Perguntar ao Cypher</button>
                </form>
            </div>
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
        aba.title = aberto ? "Esconder o Cypher Copiloto" : "Mostrar o Cypher Copiloto";
        aba.setAttribute("aria-pressed", aberto ? "true" : "false");
        try { localStorage.setItem("cypher-copiloto-fechado", aberto ? "" : "1"); } catch { /* ok */ }
    }
    abrir(!localStorage.getItem("cypher-copiloto-fechado"));
    painel.querySelector('[data-acao="fechar"]').addEventListener("click", () => abrir(false));
    // A bolinha fica sempre na barra: um clique abre o painel, outro fecha
    aba.addEventListener("click", () => {
        const aberto = !document.documentElement.classList.contains("cypher-aberto");
        abrir(aberto);
        if (aberto) agendar();
    });

    // Lugar da bolinha: logo abaixo do ícone da Meta AI na barra da esquerda, medido no ícone de verdade
    // (o WhatsApp muda a barra e o tamanho da janela muda). Sem achar o ícone, fica a posição do painel.css.
    function posicionarAba() {
        const candidatos = document.querySelectorAll('[aria-label*="Meta AI" i], [data-icon*="meta-ai" i], [data-icon*="wa-meta" i]');
        for (const c of candidatos) {
            const alvo = c.closest('button, [role="button"], a') || c;
            const r = alvo.getBoundingClientRect();
            // Só o ícone da barra estreita da esquerda (a conversa com a Meta AI na lista é larga)
            if (!r.width || r.width > 80 || r.left > 100) continue;
            const tam = aba.offsetWidth || 46;
            aba.style.left = `${Math.round(r.left + (r.width - tam) / 2)}px`;
            aba.style.top = `${Math.round(r.bottom + 10)}px`;
            return;
        }
        aba.style.left = aba.style.top = "";
    }
    posicionarAba();
    window.addEventListener("resize", posicionarAba);
    setInterval(posicionarAba, 2000); // barato: uma busca e uma medida

    // Fala com o Cypher pelo background (onde fica o login)
    function api(caminho, opcoes) {
        return new Promise((resolve, reject) => {
            chrome.runtime.sendMessage({ tipo: "api", caminho, opcoes }, r => {
                if (chrome.runtime.lastError) return reject(new Error("Recarregue a página do WhatsApp (a extensão foi atualizada)."));
                if (r?.ok) resolve(r.dados); else { const e = new Error(r?.erro || "Erro no Cypher."); e.status = r?.status; reject(e); }
            });
        });
    }
    // Login, servidor e loja: lidos uma vez e guardados até mudarem (antes era uma ida ao background a cada uso)
    let configGuardada = null;
    const config = () => configGuardada ||= new Promise(resolve => chrome.runtime.sendMessage({ tipo: "config" }, r => {
        if (chrome.runtime.lastError || !r) { configGuardada = null; return resolve({}); }
        resolve(r);
    }));

    // Versão nova do Copiloto: faixa no topo do painel com o download e o passo a passo
    function conferirVersao() {
        chrome.runtime.sendMessage({ tipo: "versaoNova" }, nova => {
            const faixa = parte("atualizar");
            if (chrome.runtime.lastError || !nova) { faixa.hidden = true; return; }
            const texto = el("p");
            texto.append(el("strong", null, `Copiloto ${nova.versao} disponível`), el("span", null, ` · você está na ${nova.instalada}`));
            const baixar = el("a", "cc-btn", "Baixar");
            baixar.href = nova.baixar;
            const como = el("a", "cc-btn cc-btn-sec", "Como atualizar");
            como.href = nova.comoAtualizar;
            [baixar, como].forEach(a => { a.target = "_blank"; a.rel = "noopener"; });
            const botoes = el("div", "cc-acoes");
            botoes.append(baixar, como);
            faixa.replaceChildren(texto, botoes);
            faixa.hidden = false;
        });
    }
    conferirVersao();
    setInterval(conferirVersao, 60 * 60 * 1000);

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
        // Mensagens seguidas do cliente ("oi" / "quanto tá o B10?" / "e a autonomia?") viram uma pergunta só,
        // para a sugestão responder tudo de uma vez (até as 3 últimas, sem nada do vendedor no meio)
        let inicio = indice;
        while (inicio > 0 && historico[inicio - 1].role === "user" && indice - inicio < 2) inicio--;
        const bloco = indice >= 0 ? historico.slice(inicio, indice + 1).map(m => m.content.trim()) : [];
        const texto = bloco.map(t => (/[.!?…]$/.test(t) ? t : `${t}.`)).join(" ").replace(/\.$/, ultima && /[.!?…]$/.test(ultima.content.trim()) ? "." : "");
        return {
            contato, historico,
            texto, id: ultima?.id || null,
            antes: indice >= 0 ? historico.slice(0, inicio) : historico, // o que veio antes das últimas mensagens do cliente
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

    // Nome do contato para a saudação ("Opa, Let!"). Contato não salvo aparece como número: sem nome.
    const nomeDoContato = () => (contatoAtual && /[A-Za-zÀ-ÿ]/.test(contatoAtual) ? contatoAtual : "");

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
    let conversaRecente = []; // últimas mensagens (sem acento), para achar a versão citada
    function padraoDoModelo(m) {
        const nome = semAcento(m.name).split(" ")[0].replace(/[^a-z0-9]/g, "");
        const marca = semAcento(m.brand?.name);
        const escapar = t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        if (/^[a-z]/.test(nome)) return new RegExp(`\\b${escapar(nome)}\\b`, "i");
        return new RegExp(`\\b${escapar(marca)}\\s*${escapar(nome)}\\b`, "i");
    }
    // O padrão de cada modelo é montado uma vez só (antes era refeito a cada mensagem lida)
    const padroes = new WeakMap();
    function padraoDe(m) {
        if (!padroes.has(m)) padroes.set(m, padraoDoModelo(m));
        return padroes.get(m);
    }
    async function mostrarCarro(historico) {
        const destino = parte("carro");
        let dados;
        try { dados = await dadosDaLoja(); } catch { destino.replaceChildren(); return; }
        // A citação mais recente vence (de trás para frente)
        let achado = null;
        for (const msg of [...historico].reverse()) {
            const texto = semAcento(msg.content);
            achado = dados.modelos.find(m => padraoDe(m).test(texto));
            if (achado) break;
        }
        // Últimas mensagens, para o cartão saber a versão citada ("jaecoo 5 prestige"); atualiza mesmo sem trocar de carro
        conversaRecente = historico.slice(-8).map(m => semAcento(m.content));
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

        // Linha discreta: nome e preço; clicando, abre os números, as condições e as ações
        const c = el("details", "cc-carro");
        const linha = el("summary");
        linha.append(el("span", "cc-carro-nome", achado.fullName),
            el("span", "cc-carro-preco", achado.soldInBrazil === false ? "só referência" : achado.priceFrom ? `a partir de ${moeda(achado.priceFrom)}` : ""));
        const corpo = el("div", "cc-carro-corpo");
        if (achado.soldInBrazil === false) corpo.append(el("p", "cc-alerta", "Só referência: não é vendido no Brasil."));
        if (blocos.length) {
            const grade = el("div", "cc-numeros");
            blocos.forEach(b => { const d = el("div", "cc-numero"); d.append(el("strong", null, b.valor), el("span", null, b.legenda)); grade.append(d); });
            corpo.append(grade);
        }
        if (condicoes.length) {
            const lista = el("ul", "cc-carro-condicoes");
            condicoes.forEach(x => lista.append(el("li", null, `${rotulos[x.audience] || x.title || "Condição"}: ${moeda(x.price)}${x.versionName ? ` (${x.versionName})` : ""}${x.confirmed ? "" : " · a confirmar"}`)));
            corpo.append(el("p", "cc-rotulo", "Condições especiais"), lista);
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
        // Cartão em imagem (o mesmo da ficha no site): só um ícone, discreto
        const imagem = el("button", "cc-btn cc-btn-sec cc-btn-icone");
        imagem.type = "button";
        imagem.title = "Mandar cartão do carro (imagem)";
        imagem.setAttribute("aria-label", "Mandar cartão do carro em imagem");
        imagem.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4.5 3.5 3 2.5-2 5 4"/></svg>';
        imagem.addEventListener("click", () => mandarCartao(achado.slug, imagem));
        acoes.append(usar, imagem, ficha);
        corpo.append(acoes);
        c.append(linha, corpo);
        destino.replaceChildren(c);
    }

    // Versão citada na conversa: compara as palavras que só a versão tem ("Prestige", "Luxury", "Elite"...)
    // com as mensagens, da mais recente para a mais antiga. Sem citação, fica a versão de entrada.
    function versaoCitada(modelo) {
        const palavras = t => semAcento(t).split(/[^a-z0-9]+/).filter(Boolean);
        const doModelo = new Set([...palavras(modelo.name), ...palavras(modelo.brand?.name || "")]);
        const opcoes = (modelo.versions || []).map(v => ({ v, proprias: palavras(v.name).filter(p => !doModelo.has(p) && p.length > 1) }))
            .filter(o => o.proprias.length);
        for (const texto of [...conversaRecente].reverse()) {
            const tem = p => new RegExp(`\\b${p}\\b`).test(texto);
            const inteiras = opcoes.filter(o => o.proprias.every(tem)).sort((a, b) => b.proprias.length - a.proprias.length);
            if (inteiras.length) return inteiras[0].v;
            // Citação parcial ("c10 ultra"): vale só se uma versão sozinha tiver mais palavras batendo
            const pontos = opcoes.map(o => ({ v: o.v, n: o.proprias.filter(tem).length })).sort((a, b) => b.n - a.n);
            if (pontos[0]?.n && pontos[0].n > (pontos[1]?.n || 0)) return pontos[0].v;
        }
        return null;
    }

    async function mandarCartao(slug, botao) {
        if (botao.disabled) return;
        botao.disabled = true;
        botao.classList.add("cc-carregando-btn");
        aviso("Montando o cartão…");
        try {
            const modelo = await api(`/api/models/${encodeURIComponent(slug)}`);
            const foto = modelo.photo ? await baixarImagem(modelo.photo) : null;
            const { usuario } = await config();
            const arquivo = await CartaoCopiloto.desenhar(modelo, foto, painel.dataset.loja, usuario?.name, versaoCitada(modelo), painel.dataset.tema);
            await anexarNaConversa(arquivo);
        } catch (erro) {
            aviso(erro?.message || "Não consegui montar o cartão.");
        } finally {
            botao.disabled = false;
            botao.classList.remove("cc-carregando-btn");
        }
    }

    // Foto do modelo pelo background (vira data URL, para o canvas não ficar "bloqueado" por outro endereço)
    const baixarImagem = caminho => new Promise(resolve => {
        chrome.runtime.sendMessage({ tipo: "imagem", caminho }, r => resolve(!chrome.runtime.lastError && r?.ok ? r.dataUrl : null));
    });

    // Anexa a imagem na conversa como se fosse colada (o WhatsApp abre a prévia com o botão de enviar).
    // Nada é enviado sozinho. Se o WhatsApp não aceitar, a imagem vai para a área de transferência.
    async function anexarNaConversa(arquivo) {
        const caixa = document.querySelector(SELETORES.caixaTexto);
        let anexou = false;
        if (caixa) {
            try {
                caixa.focus();
                const dt = new DataTransfer();
                dt.items.add(arquivo);
                const ev = new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true });
                caixa.dispatchEvent(ev);
                anexou = ev.defaultPrevented;
            } catch { anexou = false; }
        }
        if (anexou) return aviso("Cartão anexado. Confira e aperte enviar.");
        try {
            await navigator.clipboard.write([new ClipboardItem({ "image/png": arquivo })]);
            aviso(caixa ? "Copiei o cartão: cole na conversa com Ctrl+V." : "Abra uma conversa e cole o cartão com Ctrl+V.");
        } catch {
            const url = URL.createObjectURL(arquivo);
            const a = Object.assign(document.createElement("a"), { href: url, download: arquivo.name });
            document.body.append(a); a.click(); a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 4000);
            aviso("Baixei o cartão: anexe na conversa pelo clipe.");
        }
    }
    const moeda = v => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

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

    // Pergunta ao Cypher (com memória de 10 min para a mesma pergunta no mesmo contexto)
    const memoriaRespostas = new Map();
    async function perguntarAoCypher(corpo) {
        const chave = JSON.stringify(corpo);
        const guardada = memoriaRespostas.get(chave);
        if (guardada && Date.now() - guardada.em < 10 * 60 * 1000) return guardada.r;
        const r = await api("/api/assistant", { method: "POST", body: corpo });
        memoriaRespostas.set(chave, { r, em: Date.now() });
        if (memoriaRespostas.size > 40) memoriaRespostas.delete(memoriaRespostas.keys().next().value);
        return r;
    }

    // Resposta para o CLIENTE: lê a pergunta dele e mostra UMA resposta pronta para mandar.
    // Se o Cypher não tem uma resposta certa, não chuta: avisa e o vendedor pergunta pela caixa de baixo.
    let pedidoDuvida = 0;
    async function sugerir(pergunta, historico = []) {
        const destino = parte("resposta");
        const n = ++pedido;
        destino.replaceChildren(el("p", "cc-carregando", "Procurando a resposta…"));
        try {
            const r = await perguntarAoCypher({
                question: Copiloto.limparPergunta(pergunta), history: paraHistorico(historico),
                para: "cliente", nome: nomeDoContato()
            });
            if (n !== pedido) return;
            const s = Copiloto.sugestoes(r);
            const texto = r.mode === "sem-resposta" || !s.pronta ? "" : (r.mode === "cliente" ? s.texto : (s.frase || s.texto));
            destino.replaceChildren(texto
                ? cartao("Sugestão de resposta", texto, r.aviso || null, true)
                : el("p", "cc-aviso", "Não tenho uma resposta certa pra essa. Se precisar, pergunte ao Cypher aqui embaixo."));
        } catch (erro) {
            if (n !== pedido) return;
            if (erro.status === 401) avisoEntrar(destino);
            else destino.replaceChildren(el("p", "cc-alerta", erro.message));
        }
    }

    // Dúvida do VENDEDOR (caixa de baixo): quando a resposta não ficou completa ou bateu uma dúvida.
    // Responde para ele, num espaço próprio, sem apagar a sugestão para o cliente.
    async function tirarDuvida(pergunta, historico = []) {
        const destino = parte("duvida");
        const n = ++pedidoDuvida;
        destino.replaceChildren(el("p", "cc-carregando", "Procurando…"));
        try {
            const r = await perguntarAoCypher({ question: Copiloto.limparPergunta(pergunta), history: paraHistorico(historico) });
            if (n !== pedidoDuvida) return;
            const s = Copiloto.sugestoes(r);
            const texto = s.pronta ? (s.texto || s.frase) : "";
            const c = texto ? cartao("Resposta pra você", texto, r.aviso || null) : el("p", "cc-aviso", "Não achei isso na base do Cypher. Confira com o gerente ou cadastre a informação no painel.");
            const fechar = el("button", "cc-fechar");
            fechar.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';
            fechar.type = "button";
            fechar.title = "Fechar";
            fechar.addEventListener("click", () => destino.replaceChildren());
            const caixa = el("div", "cc-duvida");
            caixa.append(fechar, c);
            destino.replaceChildren(caixa);
        } catch (erro) {
            if (n !== pedidoDuvida) return;
            if (erro.status === 401) avisoEntrar(destino);
            else destino.replaceChildren(el("p", "cc-alerta", erro.message));
        }
    }

    function mostrarUltima(texto, antes) {
        const destino = parte("ultima");
        destino.replaceChildren();
        if (!texto) return;
        // O vendedor já está lendo a conversa: o painel não repete a mensagem do cliente.
        // Quando ela não parece dúvida sobre carro nem cortesia (que pede retribuição), fica só o atalho
        // para pedir a sugestão mesmo assim.
        if (!Copiloto.pareceDuvida(texto) && !Copiloto.pedeRetribuicao(texto)) {
            const b = el("button", "cc-sugerir", "Sugerir resposta para a última mensagem");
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
        if (campo.value.trim()) tirarDuvida(campo.value, lerConversa()?.historico || []);
    });
    painel.querySelector("#cc-campo").addEventListener("keydown", ev => {
        if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); parte("pergunta").requestSubmit(); }
    });

    // Cores da loja de quem entrou (Leapmotor ou Omoda | Jaecoo).
    // ADMIN e diretor trocam de loja ali mesmo, pelas abas embaixo do topo do painel.
    // Tema do painel (os mesmos do site), escolhido no ícone do Cypher na barra do Chrome; um por loja
    const TEMA_PADRAO = { leapmotor: "carbono", "omoda-jaecoo": "azul" };
    async function aplicarTema() {
        const loja = painel.dataset.loja || "leapmotor";
        let temas = {};
        try { ({ temas = {} } = await chrome.storage.local.get("temas")); } catch { /* extensão recarregada */ }
        const tema = temas[loja] || TEMA_PADRAO[loja] || "carbono";
        painel.dataset.tema = tema;
        aba.dataset.tema = tema;
    }

    async function aplicarLoja() {
        const { loja, usuario, logado } = await config();
        const atual = loja || usuario?.store || "leapmotor";
        painel.dataset.loja = atual;
        aba.dataset.loja = atual;
        aplicarTema();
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
            contatoAtual = null; ultimaId = null; assinaturaAtual = null;
            ["carro", "duvida"].forEach(n => parte(n).replaceChildren());
            parte("ultima").replaceChildren(el("p", "cc-vazio", "Abra uma conversa. Quando o cliente perguntar sobre um carro, a resposta aparece aqui."));
            parte("resposta").replaceChildren();
            return;
        }
        if (c.contato !== contatoAtual) {
            contatoAtual = c.contato;
            ultimaId = null; assinaturaAtual = null;
            ["ultima", "resposta", "carro", "duvida"].forEach(n => parte(n).replaceChildren());
            const { logado } = await config();
            if (!logado) { parte("ultima").replaceChildren(); return avisoEntrar(parte("resposta")); }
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
        }
        if (c.id && c.id !== ultimaId) {
            ultimaId = c.id;
            mostrarUltima(c.texto, c.antes);
            if (Copiloto.pareceDuvida(c.texto) || Copiloto.pedeRetribuicao(c.texto)) sugerir(c.texto, c.antes);
        }
    }

    // Só reage ao que importa: mudanças na conversa aberta. Ignora o próprio painel, a lista de conversas
    // da esquerda e tudo enquanto o painel estiver escondido. Espera a tela parar de mexer (300 ms),
    // mas nunca mais de 1 s, e roda quando o navegador está livre.
    let espera, primeiraMudanca = 0;
    function agendar() {
        const agora = Date.now();
        if (!primeiraMudanca) primeiraMudanca = agora;
        clearTimeout(espera);
        espera = setTimeout(() => {
            primeiraMudanca = 0;
            if (window.requestIdleCallback) requestIdleCallback(() => atualizar(), { timeout: 300 });
            else atualizar();
        }, Math.max(0, Math.min(300, 1000 - (agora - primeiraMudanca))));
    }
    const importa = mutacoes => mutacoes.some(m => {
        const alvo = m.target.nodeType === 1 ? m.target : m.target.parentElement;
        return alvo && !painel.contains(alvo) && !aba.contains(alvo) && !alvo.closest("#pane-side");
    });
    new MutationObserver(m => {
        if (document.documentElement.classList.contains("cypher-aberto") && importa(m)) agendar();
    }).observe(document.body, { childList: true, subtree: true });
    chrome.storage.onChanged.addListener(mudou => {
        // Trocou só o tema: pinta de novo, sem buscar nada no servidor
        if (Object.keys(mudou).every(k => k === "temas")) return aplicarTema();
        configGuardada = null; contatoAtual = null; parte("carro").dataset.slug = ""; aplicarLoja(); atualizar();
    });
    atualizar();

    // O Render grátis "dorme" depois de 15 min sem uso e leva 30-50 s para acordar.
    // Com o WhatsApp aberto e visível, o painel acorda o servidor e o mantém acordado (a cada 10 min).
    function acordar() {
        if (document.visibilityState === "visible") chrome.runtime.sendMessage({ tipo: "acordar" }, () => void chrome.runtime.lastError);
    }
    acordar();
    setInterval(acordar, 10 * 60 * 1000);
    document.addEventListener("visibilitychange", acordar);
    // Já deixa o catálogo da loja carregado, para o carro da conversa aparecer na hora
    config().then(c => { if (c.logado) dadosDaLoja().catch(() => {}); });
})();
