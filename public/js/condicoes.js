// Condições especiais por público (PCD, táxi e aplicativo, empresa...): lista e formulário.
// Usado na tela Condições especiais e na aba de Cadastros. Depende de app.js, ui.js e crm.js.

const Condicoes = (() => {
    const e = t => App.escapar(t);
    let dados = null; // { publicos, condicoes, modelos, gestor }

    async function carregar() {
        dados = await App.api("/api/condicoes");
        return dados;
    }

    // Texto da fonte: links viram clicáveis
    function comLinks(texto) {
        return e(texto).replace(/https?:\/\/[^\s<]+/g, url => `<a href="${url}" target="_blank" rel="noopener" class="fonte-link">${url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0]} ↗</a>`);
    }

    function cartao(c, { gestor }) {
        const linha = (rotulo, valor) => valor ? `<div><dt>${rotulo}</dt><dd>${e(valor)}</dd></div>` : "";
        return `<article class="cond-item ${c.expired ? "cond-vencida" : ""}">
            <div class="cond-cab">
                <div>
                    <strong>${e(c.vehicle)}</strong>
                    ${c.title ? `<span class="muted">${e(c.title)}</span>` : ""}
                </div>
                <div class="cond-preco">
                    ${c.price != null ? `<strong>${App.moeda(c.price)}</strong>` : ""}
                    ${c.listPrice != null && c.discount ? `<small class="muted">tabela ${App.moeda(c.listPrice)} · ${App.moeda(c.discount)} a menos</small>` : ""}
                </div>
            </div>
            <div class="linha cond-selos">
                ${c.confirmed ? '<span class="selo selo-oficial">Confirmado</span>' : '<span class="selo selo-estimado" title="Confira com a montadora antes de passar ao cliente">A confirmar</span>'}
                ${c.expired ? `<span class="tag tag-vencida">Venceu em ${App.data(c.validUntil)}</span>` : c.validUntil ? `<span class="tag">Válida até ${App.data(c.validUntil)}</span>` : ""}
                ${c.missing ? '<span class="tag tag-vencida">Versão fora do catálogo</span>' : ""}
            </div>
            <dl class="cond-dados">
                ${linha("Financiamento", c.financing)}
                ${linha("Quem tem direito", c.eligibility)}
                ${linha("Documentos", c.documents)}
                ${linha("Observação", c.notes)}
            </dl>
            ${c.source ? `<p class="fonte">Fonte: ${comLinks(c.source)} · atualizado em ${App.data(c.updatedAt)}</p>` : ""}
            <div class="linha cond-acoes">
                ${c.versionId && c.price != null && !c.expired ? `<a class="btn btn-sm btn-verde" href="${linkSimulacao(c)}">Usar na simulação</a>` : ""}
                <button class="btn btn-sm" type="button" data-cond-zap="${c.id}">WhatsApp</button>
                ${gestor ? `<button class="btn btn-sm btn-ghost" type="button" data-cond-editar="${c.id}">Editar</button>
                    <button class="btn btn-sm btn-ghost" type="button" data-cond-excluir="${c.id}" style="color:var(--danger)">Excluir</button>` : ""}
            </div>
        </article>`;
    }

    const rotuloPublico = id => dados.publicos.find(p => p.id === id)?.rotulo || id;
    const linkSimulacao = c => `/calculadora.html?${new URLSearchParams({ versao: c.versionId, preco: c.price, condicao: c.title || rotuloPublico(c.audience) })}`;

    // Lista agrupada por público
    function lista() {
        const { publicos, condicoes, gestor } = dados;
        const blocos = publicos.map(p => {
            const doPublico = condicoes.filter(c => c.audience === p.id);
            if (!doPublico.length && (p.id === "OUTRO" || !gestor)) return "";
            return `<section class="card cond-publico">
                <div class="secao-topo"><div><h2>${e(p.rotulo)}</h2><p class="muted">${e(p.descricao)}</p></div></div>
                ${doPublico.map(c => cartao(c, { gestor })).join("") || `<p class="muted">Nenhuma condição cadastrada ainda.</p>`}
                ${gestor ? `<p style="margin-top:12px"><button class="btn btn-sm" type="button" data-cond-nova="${p.id}">+ Cadastrar condição</button></p>` : ""}
            </section>`;
        }).join("");
        return blocos ? `<div class="cond-grade">${blocos}</div>` : "";
    }

    // Mensagem pronta para o cliente
    function mensagem(c) {
        const para = { PCD: "pessoas com deficiência (PCD)", TAXI_APP: "taxistas e motoristas de aplicativo", EMPRESA: "compra por empresa (CNPJ)" }[c.audience] || c.title || "você";
        const partes = [`Olá! Temos uma condição especial para ${para} no ${c.vehicle}:`];
        if (c.price != null) partes.push(`por ${App.moeda(c.price)}${c.listPrice && c.discount ? ` (o preço de tabela é ${App.moeda(c.listPrice)})` : ""}`);
        if (c.financing) partes.push(`com ${c.financing.charAt(0).toLowerCase()}${c.financing.slice(1)}`);
        let texto = `${partes.join(" ")}.`;
        if (c.validUntil && !c.expired) texto += ` Válida até ${App.data(c.validUntil)}.`;
        if (c.documents) texto += `\n\nPara garantir, separe: ${c.documents}`;
        return `${texto}\n\nQuer que eu reserve um horário para você conhecer o carro?`;
    }

    function enviarWhatsApp(c) {
        const j = CRM.janela(`
            <p class="eyebrow">Mensagem para o cliente</p><h2>${e(c.vehicle)}</h2>
            ${c.confirmed ? "" : '<div class="aviso-faixa" style="margin:14px 0 0">Esta condição ainda está "a confirmar". Confira com a montadora antes de enviar.</div>'}
            <div class="campo" style="margin-top:14px"><label for="zTel">WhatsApp do cliente (opcional)</label><input class="input" id="zTel" inputmode="tel" placeholder="(11) 99999-9999"></div>
            <div class="campo" style="margin-top:14px"><label for="zMsg">Mensagem</label><textarea class="input" id="zMsg" rows="7">${e(mensagem(c))}</textarea></div>
            <div class="modal-acoes"><button type="button" class="btn btn-ghost" data-fechar>Cancelar</button><button type="submit" class="btn btn-primario">Abrir no WhatsApp</button></div>`);
        j.form.addEventListener("submit", ev => {
            ev.preventDefault();
            let d = j.$("#zTel").value.replace(/\D/g, "");
            if (d.length >= 12 && d.startsWith("55")) d = d.slice(2);
            window.open(CRM.zap(d, j.$("#zMsg").value), "_blank", "noopener");
            j.fechar();
        });
    }

    // Formulário de cadastro e edição (gestores)
    function formulario(c, { publico, aoSalvar } = {}) {
        c = c || { audience: publico || "PCD" };
        const modelos = dados.modelos;
        const opcoesModelo = modelos.map(m => `<option value="${e(m.slug)}" ${m.slug === c.modelSlug ? "selected" : ""}>${e(m.nome)}</option>`).join("");
        const opcoesVersao = slug => {
            const m = modelos.find(x => x.slug === slug);
            return `<option value="">Todas as versões</option>` + (m?.versoes || []).map(v =>
                `<option value="${e(v.name)}" ${v.name === c.versionName ? "selected" : ""}>${e(v.name)}${v.price ? ` · ${App.moeda(v.price)}` : ""}</option>`).join("");
        };
        const data = c.validUntil ? new Date(c.validUntil).toISOString().slice(0, 10) : "";
        const j = CRM.janela(`
            <p class="eyebrow">Condição especial</p><h2>${c.id ? "Editar condição" : "Nova condição"}</h2>
            <div class="form-grade" style="margin-top:16px">
                <div class="campo"><label for="kPublico">Público *</label><select class="input" id="kPublico">${dados.publicos.map(p => `<option value="${p.id}" ${p.id === c.audience ? "selected" : ""}>${e(p.rotulo)}</option>`).join("")}</select></div>
                <div class="campo" id="kTituloCampo"><label for="kTitulo">Nome da condição *</label><input class="input" id="kTitulo" maxlength="80" value="${e(c.title || "")}" placeholder="Ex.: Produtor rural"></div>
                <div class="campo"><label for="kModelo">Modelo *</label><select class="input" id="kModelo">${opcoesModelo}</select></div>
                <div class="campo"><label for="kVersao">Versão</label><select class="input" id="kVersao">${opcoesVersao(c.modelSlug || modelos[0]?.slug)}</select></div>
                <div class="campo"><label for="kPreco">Preço especial (R$)</label><input class="input" id="kPreco" inputmode="decimal" value="${c.price ?? ""}" placeholder="Ex.: 161390"></div>
                <div class="campo"><label for="kValidade">Válida até</label><input class="input" id="kValidade" type="date" value="${data}"></div>
            </div>
            <div class="campo" style="margin-top:14px"><label for="kFin">Financiamento</label><input class="input" id="kFin" maxlength="200" value="${e(c.financing || "")}" placeholder="Ex.: Até 84 meses pelo Banco Stellantis"></div>
            <div class="campo" style="margin-top:14px"><label for="kDireito">Quem tem direito</label><textarea class="input" id="kDireito" rows="2" maxlength="600">${e(c.eligibility || "")}</textarea></div>
            <div class="campo" style="margin-top:14px"><label for="kDocs">Documentos que o cliente precisa levar</label><textarea class="input" id="kDocs" rows="2" maxlength="600">${e(c.documents || "")}</textarea></div>
            <div class="campo" style="margin-top:14px"><label for="kObs">Observação</label><textarea class="input" id="kObs" rows="2" maxlength="600">${e(c.notes || "")}</textarea></div>
            <div class="campo" style="margin-top:14px"><label for="kFonte">Fonte (de onde veio a informação, pode ter link)</label><input class="input" id="kFonte" maxlength="400" value="${e(c.source || "")}" placeholder="Ex.: Circular da montadora de 01/12/2026"></div>
            <label class="checa" style="margin-top:14px"><input type="checkbox" id="kOk" ${c.confirmed ? "checked" : ""}> Confirmei com a montadora: pode passar ao cliente</label>
            <div class="modal-acoes"><button type="button" class="btn btn-ghost" data-fechar>Cancelar</button><button type="submit" class="btn btn-primario">Salvar</button></div>`, { largo: true });
        const titulo = () => { j.$("#kTituloCampo").hidden = j.$("#kPublico").value !== "OUTRO"; };
        j.$("#kPublico").addEventListener("change", titulo);
        j.$("#kModelo").addEventListener("change", () => { c.versionName = null; j.$("#kVersao").innerHTML = opcoesVersao(j.$("#kModelo").value); });
        titulo();
        j.form.addEventListener("submit", async ev => {
            ev.preventDefault();
            const botao = j.form.querySelector('[type="submit"]');
            botao.disabled = true;
            try {
                const corpo = {
                    audience: j.$("#kPublico").value, title: j.$("#kPublico").value === "OUTRO" ? j.$("#kTitulo").value : "",
                    modelSlug: j.$("#kModelo").value, versionName: j.$("#kVersao").value, price: j.$("#kPreco").value,
                    validUntil: j.$("#kValidade").value ? `${j.$("#kValidade").value}T23:59:59-03:00` : "",
                    financing: j.$("#kFin").value, eligibility: j.$("#kDireito").value, documents: j.$("#kDocs").value,
                    notes: j.$("#kObs").value, source: j.$("#kFonte").value, confirmed: j.$("#kOk").checked
                };
                await App.api(c.id ? `/api/condicoes/${c.id}` : "/api/condicoes", { method: c.id ? "PUT" : "POST", body: corpo });
                j.fechar();
                UI.sucesso("Condição salva.");
                aoSalvar?.();
            } catch (erro) { UI.erro(erro); botao.disabled = false; }
        });
    }

    // Liga os botões da lista dentro de um contêiner; recarregar() redesenha depois de salvar
    function ligar(conteiner, recarregar) {
        conteiner.addEventListener("click", async ev => {
            const b = ev.target.closest("[data-cond-nova],[data-cond-editar],[data-cond-excluir],[data-cond-zap]");
            if (!b || !dados) return;
            const c = dados.condicoes.find(x => x.id === Number(b.dataset.condEditar || b.dataset.condExcluir || b.dataset.condZap));
            if (b.dataset.condNova) return formulario(null, { publico: b.dataset.condNova, aoSalvar: recarregar });
            if (b.dataset.condEditar) return formulario(c, { aoSalvar: recarregar });
            if (b.dataset.condZap) return enviarWhatsApp(c);
            if (b.dataset.condExcluir) {
                if (!await UI.confirmar(`Excluir a condição ${rotuloPublico(c.audience)} do ${c.vehicle}? A exclusão fica no histórico.`, { textoOk: "Excluir", perigo: true })) return;
                try { await App.api(`/api/condicoes/${c.id}`, { method: "DELETE" }); UI.sucesso("Condição excluída."); recarregar(); } catch (erro) { UI.erro(erro); }
            }
        });
    }

    return { carregar, lista, formulario, ligar, dados: () => dados };
})();
