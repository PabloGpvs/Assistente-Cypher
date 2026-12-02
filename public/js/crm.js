// Peças de vendas usadas em várias telas: rótulos, datas, WhatsApp e janelas
// (novo cliente, agendar, concluir, perder negociação, mensagem pronta).
// Depende de js/app.js e js/ui.js.

const CRM = (() => {
    const e = t => App.escapar(t);
    let cacheMeta = null;
    const meta = () => (cacheMeta ||= App.api("/api/crm/meta"));

    const rotulo = (lista, id) => (lista || []).find(x => x.id === id)?.rotulo || id || "";

    // Telefone e WhatsApp
    const fone = d => {
        if (!d) return "";
        return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : d;
    };
    const zap = (d, texto = "") => `https://wa.me/${d ? (d.length <= 11 ? "55" + d : d) : ""}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;

    // Datas (no fuso do aparelho)
    const chaveDia = d => { const x = new Date(d); return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`; };
    const hora = d => new Date(d).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    function quando(iso) {
        const d = new Date(iso);
        const hoje = new Date();
        const amanha = new Date(hoje.getTime() + 86400000);
        const ontem = new Date(hoje.getTime() - 86400000);
        if (chaveDia(d) === chaveDia(hoje)) return `Hoje, ${hora(d)}`;
        if (chaveDia(d) === chaveDia(amanha)) return `Amanhã, ${hora(d)}`;
        if (chaveDia(d) === chaveDia(ontem)) return `Ontem, ${hora(d)}`;
        const dias = Math.round((d - hoje) / 86400000);
        const data = d.toLocaleDateString("pt-BR", { weekday: Math.abs(dias) < 7 ? "short" : undefined, day: "2-digit", month: "2-digit" });
        return `${data.replace(".", "")}, ${hora(d)}`;
    }
    function ha(iso) {
        const min = Math.round((Date.now() - new Date(iso)) / 60000);
        if (min < 1) return "agora";
        if (min < 60) return `há ${min} min`;
        const h = Math.round(min / 60);
        if (h < 24) return `há ${h} h`;
        const dias = Math.round(h / 24);
        return dias === 1 ? "ontem" : `há ${dias} dias`;
    }
    const atrasada = iso => new Date(iso).getTime() < Date.now();
    // valor para <input type="datetime-local">
    const paraInput = d => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };
    function sugestoes() {
        const em = (dias, h, m = 0) => { const d = new Date(); d.setDate(d.getDate() + dias); d.setHours(h, m, 0, 0); return d; };
        const seg = () => { const d = new Date(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); d.setHours(10, 0, 0, 0); return d; };
        const agora = new Date();
        const lista = [];
        if (agora.getHours() < 17) lista.push(["Hoje 18h", em(0, 18)]);
        lista.push(["Amanhã 10h", em(1, 10)], ["Amanhã 15h", em(1, 15)], ["Em 2 dias", em(2, 10)], ["Em 1 semana", em(7, 10)], ["Segunda 10h", seg()]);
        return lista;
    }

    const TIPO_ICONE = { LIGAR: "☎", WHATSAPP: "✉", TEST_DRIVE: "⚑", VISITA: "⌂", OUTRO: "•" };

    // Janela genérica
    function janela(html, { largo = false, aoFechar } = {}) {
        const fundo = document.createElement("div");
        fundo.className = "modal-fundo";
        fundo.innerHTML = `<form class="modal ${largo ? "modal-largo" : ""}" role="dialog" aria-modal="true" novalidate>${html}</form>`;
        document.body.appendChild(fundo);
        const form = fundo.querySelector("form");
        const esc = ev => { if (ev.key === "Escape") fechar(); };
        const fechar = () => { fundo.remove(); document.removeEventListener("keydown", esc); aoFechar?.(); };
        fundo.addEventListener("click", ev => { if (ev.target === fundo || ev.target.closest("[data-fechar]")) fechar(); });
        document.addEventListener("keydown", esc);
        setTimeout(() => form.querySelector("input:not([type=hidden]),select,textarea")?.focus(), 30);
        return { form, fechar, $: s => form.querySelector(s) };
    }

    // Envio com botão travado e erro em aviso
    function aoEnviar(form, acao) {
        form.addEventListener("submit", async ev => {
            ev.preventDefault();
            const botao = form.querySelector('[type="submit"]');
            const texto = botao?.textContent;
            if (botao) { botao.disabled = true; botao.textContent = "Salvando…"; }
            try { await acao(); } catch (erro) { UI.erro(erro); } finally { if (botao?.isConnected) { botao.disabled = false; botao.textContent = texto; } }
        });
    }

    const campoData = (id, valor) => `<div class="campo-quando">
        <div class="campo"><label for="${id}">Quando</label><input class="input" type="datetime-local" id="${id}" value="${valor ? paraInput(valor) : ""}" required></div>
        <div class="chips chips-sm" data-alvo="${id}">${sugestoes().map(([r, d]) => `<button type="button" class="chip" data-quando="${paraInput(d)}">${r}</button>`).join("")}</div></div>`;
    function ligarSugestoes(form) {
        form.querySelectorAll("[data-alvo]").forEach(box => box.addEventListener("click", ev => {
            const b = ev.target.closest("[data-quando]");
            if (!b) return;
            form.querySelector(`#${box.dataset.alvo}`).value = b.dataset.quando;
            box.querySelectorAll(".chip").forEach(c => c.classList.toggle("ativo", c === b));
        }));
    }

    // Novo cliente
    async function novoCliente({ aoCriar } = {}) {
        const m = await meta();
        const amanha = sugestoes().find(([r]) => r === "Amanhã 10h")[1];
        const j = janela(`
            <p class="eyebrow">Novo cliente</p>
            <h2>Quem você está atendendo?</h2>
            <div class="form-grade" style="margin-top:16px">
                <div class="campo"><label for="cNome">Nome *</label><input class="input" id="cNome" maxlength="80" autocomplete="off" required></div>
                <div class="campo"><label for="cTel">WhatsApp</label><input class="input" id="cTel" inputmode="tel" placeholder="(11) 99999-9999" autocomplete="off"></div>
                <div class="campo"><label for="cModelo">Interesse</label><select class="input" id="cModelo"><option value="">Ainda não sabe</option>${m.modelos.map(x => `<option value="${e(x.slug)}">${e(x.name)}</option>`).join("")}</select></div>
                <div class="campo"><label for="cOrigem">Como chegou</label><select class="input" id="cOrigem">${m.origens.map(o => `<option value="${o.id}">${e(o.rotulo)}</option>`).join("")}</select></div>
                <div class="campo"><label for="cCarro">Carro atual (troca)</label><input class="input" id="cCarro" maxlength="80" placeholder="Ex.: Corolla 2019"></div>
                ${m.gestor ? `<div class="campo"><label for="cDono">Vendedor</label><select class="input" id="cDono">${m.vendedores.map(v => `<option value="${v.id}" ${v.id === App.usuario()?.id ? "selected" : ""}>${e(v.name)}</option>`).join("")}</select></div>` : ""}
            </div>
            <div class="campo" style="margin-top:14px"><label for="cObs">Anotações</label><textarea class="input" id="cObs" rows="2" maxlength="1000" placeholder="O que ele procura, prazo, forma de pagamento…"></textarea></div>
            <fieldset class="proximo-passo">
                <legend>Próximo passo</legend>
                <div class="form-grade">
                    <div class="campo"><label for="cTipo">O quê</label><select class="input" id="cTipo"><option value="">Nenhum por enquanto</option>${m.tiposTarefa.map(t => `<option value="${t.id}" ${t.id === "LIGAR" ? "selected" : ""}>${e(t.rotulo)}</option>`).join("")}</select></div>
                    ${campoData("cQuando", amanha)}
                </div>
            </fieldset>
            <div class="modal-acoes">
                <button type="button" class="btn btn-ghost" data-fechar>Cancelar</button>
                <button type="submit" class="btn btn-primario">Cadastrar</button>
            </div>`, { largo: true });
        ligarSugestoes(j.form);
        j.$("#cTipo").addEventListener("change", () => { j.form.querySelector(".campo-quando").hidden = !j.$("#cTipo").value; });

        aoEnviar(j.form, async () => {
            if (!j.$("#cNome").value.trim()) { j.$("#cNome").focus(); throw new Error("Informe o nome do cliente."); }
            const tipo = j.$("#cTipo").value;
            try {
                const c = await App.api("/api/customers", { method: "POST", body: {
                    name: j.$("#cNome").value, phone: j.$("#cTel").value, modelSlug: j.$("#cModelo").value, origin: j.$("#cOrigem").value,
                    currentCar: j.$("#cCarro").value, notes: j.$("#cObs").value, ownerId: j.$("#cDono")?.value,
                    task: tipo && j.$("#cQuando").value ? { kind: tipo, dueAt: new Date(j.$("#cQuando").value).toISOString() } : undefined
                } });
                j.fechar();
                UI.sucesso(`${c.name.split(" ")[0]} cadastrado.`);
                (aoCriar || (x => { location.href = `/cliente.html?id=${x.id}`; }))(c);
            } catch (erro) {
                // Telefone de cliente que já existe: oferece abrir
                if (/telefone/.test(erro.message) && erro.existente) {
                    if (await UI.confirmar(`${erro.message} Abrir o cadastro dele?`, { textoOk: "Abrir cliente" })) location.href = `/cliente.html?id=${erro.existente}`;
                    return;
                }
                throw erro;
            }
        });
    }

    // Agendar
    async function agendar({ customerId, opportunityId, kind = "LIGAR", titulo = "", aoSalvar } = {}) {
        const m = await meta();
        const j = janela(`
            <p class="eyebrow">Agendar</p>
            <h2>Próximo passo</h2>
            <div class="form-grade" style="margin-top:16px">
                <div class="campo"><label for="tTipo">O quê</label><select class="input" id="tTipo">${m.tiposTarefa.map(t => `<option value="${t.id}" ${t.id === kind ? "selected" : ""}>${e(t.rotulo)}</option>`).join("")}</select></div>
                <div class="campo"><label for="tTitulo">Descrição</label><input class="input" id="tTitulo" maxlength="120" value="${e(titulo)}" placeholder="Ex.: Ligar para falar da avaliação do usado"></div>
            </div>
            <div style="margin-top:14px">${campoData("tQuando", sugestoes().find(([r]) => r === "Amanhã 10h")[1])}</div>
            <div class="modal-acoes">
                <button type="button" class="btn btn-ghost" data-fechar>Cancelar</button>
                <button type="submit" class="btn btn-primario">Agendar</button>
            </div>`);
        ligarSugestoes(j.form);
        aoEnviar(j.form, async () => {
            if (!j.$("#tQuando").value) throw new Error("Escolha a data e a hora.");
            const t = await App.api("/api/tasks", { method: "POST", body: {
                customerId, opportunityId, kind: j.$("#tTipo").value, title: j.$("#tTitulo").value, dueAt: new Date(j.$("#tQuando").value).toISOString()
            } });
            j.fechar();
            UI.sucesso("Agendado.");
            aoSalvar?.(t);
        });
    }

    // Concluir lembrete (e já marcar o próximo)
    async function concluir(tarefa, { aoSalvar } = {}) {
        const m = await meta();
        const j = janela(`
            <p class="eyebrow">Concluir</p>
            <h2>${e(tarefa.title)}</h2>
            <p class="muted">${e(tarefa.customer?.name || "")}</p>
            <div class="campo" style="margin-top:16px"><label for="kRes">Como foi? (opcional)</label><textarea class="input" id="kRes" rows="2" maxlength="300" placeholder="Ex.: Atendeu, vem sábado fazer o test drive."></textarea></div>
            <fieldset class="proximo-passo">
                <legend>Próximo passo</legend>
                <div class="form-grade">
                    <div class="campo"><label for="kTipo">O quê</label><select class="input" id="kTipo"><option value="">Nenhum</option>${m.tiposTarefa.map(t => `<option value="${t.id}">${e(t.rotulo)}</option>`).join("")}</select></div>
                    ${campoData("kQuando", sugestoes().find(([r]) => r === "Em 2 dias")[1])}
                </div>
            </fieldset>
            <div class="modal-acoes">
                <button type="button" class="btn btn-ghost" data-fechar>Cancelar</button>
                <button type="submit" class="btn btn-primario">Concluir</button>
            </div>`);
        ligarSugestoes(j.form);
        j.form.querySelector(".campo-quando").hidden = true;
        j.$("#kTipo").addEventListener("change", () => { j.form.querySelector(".campo-quando").hidden = !j.$("#kTipo").value; });
        aoEnviar(j.form, async () => {
            await App.api(`/api/tasks/${tarefa.id}`, { method: "PATCH", body: { done: true, result: j.$("#kRes").value } });
            if (j.$("#kTipo").value && j.$("#kQuando").value && tarefa.customerId) {
                await App.api("/api/tasks", { method: "POST", body: { customerId: tarefa.customerId, opportunityId: tarefa.opportunityId, kind: j.$("#kTipo").value, dueAt: new Date(j.$("#kQuando").value).toISOString() } });
            }
            j.fechar();
            UI.sucesso("Feito!");
            aoSalvar?.();
        });
    }

    // Reagendar
    function reagendar(tarefa, { aoSalvar } = {}) {
        const j = janela(`
            <p class="eyebrow">Reagendar</p>
            <h2>${e(tarefa.title)}</h2>
            <p class="muted">${e(tarefa.customer?.name || "")} · estava para ${e(quando(tarefa.dueAt))}</p>
            <div style="margin-top:14px">${campoData("rQuando", sugestoes().find(([r]) => r === "Amanhã 10h")[1])}</div>
            <div class="modal-acoes"><button type="button" class="btn btn-ghost" data-fechar>Cancelar</button><button type="submit" class="btn btn-primario">Reagendar</button></div>`);
        ligarSugestoes(j.form);
        aoEnviar(j.form, async () => {
            if (!j.$("#rQuando").value) throw new Error("Escolha a data e a hora.");
            await App.api(`/api/tasks/${tarefa.id}`, { method: "PATCH", body: { dueAt: new Date(j.$("#rQuando").value).toISOString() } });
            j.fechar();
            UI.sucesso("Reagendado.");
            aoSalvar?.();
        });
    }

    // Mudar etapa (perdido pede o motivo)
    async function mudarEtapa(opp, etapa, { aoSalvar } = {}) {
        const m = await meta();
        if (etapa !== "PERDIDO" && etapa !== "GANHO") {
            const r = await App.api(`/api/opportunities/${opp.id}`, { method: "PATCH", body: { stage: etapa } });
            aoSalvar?.(r);
            return r;
        }
        return new Promise(resolve => {
            const ganho = etapa === "GANHO";
            const j = janela(ganho ? `
                <p class="eyebrow">Venda fechada</p>
                <h2>Parabéns!</h2>
                <div class="form-grade" style="margin-top:16px">
                    <div class="campo"><label for="gModelo">Modelo vendido</label><select class="input" id="gModelo"><option value="">—</option>${m.modelos.map(x => `<option value="${e(x.slug)}" ${x.slug === opp.modelSlug ? "selected" : ""}>${e(x.name)}</option>`).join("")}</select></div>
                    <div class="campo"><label for="gValor">Valor da venda (R$)</label><input class="input" id="gValor" inputmode="decimal" value="${opp.value ?? ""}" placeholder="Ex.: 189990"></div>
                </div>
                <label class="checa" style="margin-top:14px"><input type="checkbox" id="gPos" checked> Agendar mensagem de pós-venda em 7 dias</label>
                <div class="modal-acoes"><button type="button" class="btn btn-ghost" data-fechar>Cancelar</button><button type="submit" class="btn btn-primario">Registrar venda</button></div>` : `
                <p class="eyebrow">Negociação perdida</p>
                <h2>O que aconteceu?</h2>
                <p class="muted" style="margin-top:4px">O motivo alimenta o painel de vendas e mostra onde melhorar.</p>
                <div class="motivos" style="margin-top:14px">${m.motivosPerda.map(x => `<label class="perfil-opcao"><input type="radio" name="motivo" value="${x.id}"><span>${e(x.rotulo)}</span></label>`).join("")}</div>
                <div class="form-grade" style="margin-top:14px">
                    <div class="campo"><label for="pPara">Comprou qual? (se souber)</label><input class="input" id="pPara" maxlength="80" placeholder="Ex.: BYD Song Pro"></div>
                    <div class="campo"><label for="pObs">Detalhe</label><input class="input" id="pObs" maxlength="300" placeholder="Ex.: achou a parcela alta"></div>
                </div>
                <div class="modal-acoes"><button type="button" class="btn btn-ghost" data-fechar>Cancelar</button><button type="submit" class="btn btn-perigo">Marcar como perdida</button></div>`, { aoFechar: () => resolve(null) });
            aoEnviar(j.form, async () => {
                let body;
                if (ganho) {
                    const v = j.$("#gValor").value.replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, "");
                    body = { stage: "GANHO", modelSlug: j.$("#gModelo").value || undefined, value: v ? Number(v) : undefined };
                } else {
                    const motivo = j.form.querySelector('[name="motivo"]:checked')?.value;
                    if (!motivo) throw new Error("Escolha o motivo.");
                    body = { stage: "PERDIDO", lostReason: motivo, lostTo: j.$("#pPara").value, lostNote: j.$("#pObs").value };
                }
                const r = await App.api(`/api/opportunities/${opp.id}`, { method: "PATCH", body });
                if (ganho && j.$("#gPos").checked && opp.customerId) {
                    const d = new Date(); d.setDate(d.getDate() + 7); d.setHours(10, 0, 0, 0);
                    await App.api("/api/tasks", { method: "POST", body: { customerId: opp.customerId, opportunityId: opp.id, kind: "WHATSAPP", title: "Pós-venda: como está o carro?", dueAt: d.toISOString() } });
                }
                resolve(r);
                j.fechar();
                UI.sucesso(ganho ? "Venda registrada!" : "Negociação encerrada.");
                aoSalvar?.(r);
            });
        });
    }

    // Mensagens prontas de WhatsApp
    // {cliente} {vendedor} {marca} {modelo} {veiculo} {link} {validade} {data}
    const MODELOS_MSG = [
        { id: "primeiro", rotulo: "Primeiro contato", texto: "Olá, {cliente}! Aqui é {vendedor}, do time {marca}. Obrigado pelo interesse{no modelo}. Posso te mandar a ficha completa e os valores? Qual o melhor horário para conversarmos?" },
        { id: "convite", rotulo: "Convidar para test drive", texto: "Oi, {cliente}! Que tal sentir{o modelo} na prática? Tenho horários para test drive esta semana, sem compromisso. Qual dia fica melhor para você?" },
        { id: "confirmar", rotulo: "Confirmar test drive", precisa: "testDrive", texto: "Oi, {cliente}! Confirmando seu test drive{do modelo} {data}. Traga sua CNH. Se tiver algum imprevisto, me avise por aqui. Até lá!" },
        { id: "pos-test", rotulo: "Depois do test drive", texto: "Oi, {cliente}! O que achou{do modelo}? Se ficou alguma dúvida sobre autonomia, recarga ou valores, me chama que eu explico. Posso montar uma simulação para você?" },
        { id: "proposta", rotulo: "Enviar a simulação", precisa: "proposta", texto: "Olá, {cliente}! Aqui está a sua simulação do {veiculo}, válida até {validade}:\n{link}" },
        { id: "vencendo", rotulo: "Simulação vencendo", precisa: "proposta", texto: "Oi, {cliente}! Passando para lembrar que a sua simulação do {veiculo} vale até {validade}. Quer que eu segure essas condições para você?\n{link}" },
        { id: "retomar", rotulo: "Retomar contato", texto: "Oi, {cliente}, tudo bem? Faz alguns dias que conversamos{sobre o modelo}. Ainda está pensando na troca? Se quiser, te mando as condições deste mês." },
        { id: "pos-venda", rotulo: "Pós-venda", texto: "{cliente}, parabéns pelo seu {modelo ou carro novo}! Obrigado pela confiança. Qualquer dúvida sobre recarga, aplicativo ou revisões, é só me chamar por aqui." },
        { id: "livre", rotulo: "Mensagem livre", texto: "Olá, {cliente}! " }
    ];

    function preencher(texto, x) {
        const modelo = x.modelo || "";
        return texto
            .replace("{no modelo}", modelo ? ` no ${modelo}` : "")
            .replace("{o modelo}", modelo ? ` o ${modelo}` : " o carro")
            .replace("{do modelo}", modelo ? ` do ${modelo}` : "")
            .replace("{sobre o modelo}", modelo ? ` sobre o ${modelo}` : "")
            .replace("{modelo ou carro novo}", modelo || "carro novo")
            .replace("{cliente}", x.cliente || "")
            .replace("{vendedor}", x.vendedor || "")
            .replace("{marca}", x.marca || "")
            .replace("{veiculo}", x.veiculo || modelo)
            .replace("{validade}", x.validade || "")
            .replace("{link}", x.link || "")
            .replace("{data}", x.data || "");
    }

    // dados: { customer: {id, name, phone}, modelName, stage, proposal: {vehicle, validUntil, url}, testDrive: {dueAt} }
    async function mensagem(dados, { sugerida, aoEnviar: depois } = {}) {
        const m = await meta();
        const c = dados.customer || {};
        if (!c.phone) UI.info("Este cliente está sem WhatsApp. O WhatsApp vai abrir para você escolher o contato.");
        const vars = {
            cliente: (c.name || "").split(" ")[0], vendedor: (App.usuario()?.name || "").split(" ")[0], marca: m.marca || "",
            modelo: (dados.modelName || "").replace(new RegExp(`^${(m.marca || "").split(" / ")[0]}\\s+`), ""),
            veiculo: dados.proposal?.vehicle, link: dados.proposal ? location.origin + dados.proposal.url : "",
            validade: dados.proposal ? App.data(dados.proposal.validUntil) : "",
            data: dados.testDrive ? quando(dados.testDrive.dueAt).replace(/^(Hoje|Amanhã|Ontem)/, s => s.toLowerCase()).replace(", ", " às ") : ""
        };
        const disponiveis = MODELOS_MSG.filter(t => !t.precisa || (t.precisa === "proposta" ? dados.proposal : dados.testDrive));
        const padrao = sugerida && disponiveis.some(t => t.id === sugerida) ? sugerida : sugerirModelo(dados, disponiveis);

        const j = janela(`
            <p class="eyebrow">WhatsApp · ${e(c.name || "")}${c.phone ? ` · ${e(fone(c.phone))}` : ""}</p>
            <h2>Mensagem pronta</h2>
            <div class="chips chips-sm" id="mModelos" style="margin-top:14px">${disponiveis.map(t => `<button type="button" class="chip ${t.id === padrao ? "ativo" : ""}" data-id="${t.id}">${e(t.rotulo)}</button>`).join("")}</div>
            <div class="campo" style="margin-top:14px"><label for="mTexto">Texto (pode editar)</label><textarea class="input" id="mTexto" rows="6" maxlength="1500"></textarea></div>
            <div class="modal-acoes">
                <button type="button" class="btn btn-ghost" data-fechar>Cancelar</button>
                <button type="button" class="btn" id="mCopiar">Copiar</button>
                <button type="submit" class="btn btn-primario">Abrir no WhatsApp</button>
            </div>`, { largo: true });
        let atual = padrao;
        const aplicar = id => { atual = id; j.$("#mTexto").value = preencher(MODELOS_MSG.find(t => t.id === id).texto, vars); };
        aplicar(padrao);
        j.$("#mModelos").addEventListener("click", ev => {
            const b = ev.target.closest("[data-id]");
            if (!b) return;
            j.$("#mModelos").querySelectorAll(".chip").forEach(x => x.classList.toggle("ativo", x === b));
            aplicar(b.dataset.id);
        });
        j.$("#mCopiar").addEventListener("click", async () => {
            try { await navigator.clipboard.writeText(j.$("#mTexto").value); UI.sucesso("Texto copiado."); } catch { UI.erro("Não foi possível copiar."); }
        });
        j.form.addEventListener("submit", async ev => {
            ev.preventDefault();
            const texto = j.$("#mTexto").value.trim();
            if (!texto) return UI.erro("Escreva a mensagem.");
            window.open(zap(c.phone, texto), "_blank", "noopener");
            // Registra na linha do tempo (e "Novo" vira "Em contato")
            if (c.id) {
                const nome = MODELOS_MSG.find(t => t.id === atual)?.rotulo || "Mensagem";
                App.api(`/api/customers/${c.id}/events`, { method: "POST", body: { kind: "MENSAGEM", text: `WhatsApp: ${nome}` } }).then(() => depois?.()).catch(() => {});
            }
            j.fechar();
        });
    }

    // Mensagem mais provável para o momento da negociação
    function sugerirModelo(d, disponiveis) {
        const tem = id => disponiveis.some(t => t.id === id);
        if (d.stage === "GANHO") return "pos-venda";
        if (d.testDrive && tem("confirmar")) return "confirmar";
        if (d.proposal && tem("vencendo") && new Date(d.proposal.validUntil) - Date.now() < 2 * 86400000) return "vencendo";
        if (d.proposal && tem("proposta") && d.stage === "NEGOCIACAO") return "proposta";
        if (d.stage === "TEST_DRIVE") return "pos-test";
        if (d.stage === "NOVO") return "primeiro";
        if ((d.daysInStage || 0) >= 3) return "retomar";
        return "convite";
    }

    return { meta, rotulo, fone, zap, quando, ha, atrasada, chaveDia, paraInput, TIPO_ICONE, janela, novoCliente, agendar, concluir, reagendar, mudarEtapa, mensagem };
})();
