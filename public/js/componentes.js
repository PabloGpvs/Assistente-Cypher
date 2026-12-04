// Pedaços de interface reutilizados em várias telas.

const Componentes = (() => {
    const e = App.escapar;

    // Cartão no estilo vitrine: imagem em destaque, nome grande e chamada "Conheça".
    function cardVeiculo(m) {
        const h = m.highlights || {};
        return `<a class="veiculo-card" href="/veiculo.html?m=${encodeURIComponent(m.slug)}">
            <div class="vc-imagem">
                ${m.soldInBrazil === false ? '<span class="badge-ref">Só referência</span>' : `<span class="${m.brand?.own ? "badge-propria" : "badge-rival"}">${m.brand?.own ? "Nossa marca" : "Concorrente"}</span>`}
                ${App.imagem(m)}
            </div>
            <div class="vc-corpo">
                <div>
                    <div class="vc-marca">${e(m.brand?.name)} · ${e((m.powertrains || [m.powertrain]).map(p => App.MOTOR[p] || p).join(" ou "))}</div>
                    <div class="vc-nome">${e(m.name)}</div>
                    ${m.tagline ? `<div class="vc-desc">${e(m.tagline)}</div>` : m.segment ? `<div class="vc-desc">${e(m.segment)}</div>` : ""}
                </div>
                <div class="mini-specs">
                    ${h.autonomia == null && h.consumo != null
                        ? `<div><strong>${App.numero(h.consumo, 1)}</strong>km/l na cidade (Inmetro)</div>`
                        : `<div><strong>${App.numero(h.autonomia)}</strong>km elétricos (${e(h.autonomiaCiclo || "")})</div>`}
                    <div><strong>${App.numero(h.potencia)}</strong>cv</div>
                    <div><strong>${App.numero(h.bateria, 1)}</strong>kWh</div>
                </div>
                <div class="vc-acao">
                    ${m.soldInBrazil === false ? '<span class="vc-preco"><small>Não vendido</small><br><strong>no Brasil</strong></span>' : `<span class="vc-preco"><small>a partir de</small><br><strong>${App.moeda(m.priceFrom)}</strong> ${m.priceStatus ? App.selo(m.priceStatus, true) : ""}</span>`}
                    <span class="btn btn-primario">${m.name.length <= 6 ? `Conheça o ${e(m.name)}` : "Ver ficha"} ›</span>
                </div>
            </div>
        </a>`;
    }

    function resultadoBusca(r) {
        const link = r.modelSlug ? `/veiculo.html?m=${encodeURIComponent(r.modelSlug)}` : "/argumentos.html";
        return `<a class="resultado" href="${link}">
            <div class="meta"><span class="tag">${e(r.kind)}</span>${App.selo(r.status)} ${App.fonte(r.source, r.updatedAt, false)}</div>
            <strong>${e(r.title)}</strong>
            <p>${e(r.text)}</p>
        </a>`;
    }

    function argumento(a) {
        const tipos = { DIFERENCIAL: "Diferencial", OBJECAO: "Objeção", FAQ: "Dúvida frequente", ARGUMENTO: "Argumento de venda" };
        return `<article class="card arg">
            <div class="linha" style="justify-content:space-between">
                <span class="arg-tipo ${a.type}">${tipos[a.type]}${a.model ? " · " + e(a.model.name) : ""}</span>
                ${App.selo(a.status)}
            </div>
            <h3>${e(a.title)}</h3>
            <p>${e(a.body)}</p>
            <div class="linha">${(a.tags || []).map(t => `<span class="tag">${e(t)}</span>`).join("")}</div>
            ${App.fonte(a.source, a.updatedAt)}
            <div class="linha"><button class="btn btn-sm" data-copiar="${e(a.body)}">Copiar texto</button></div>
        </article>`;
    }


    // Proposta para o cliente
    // abre a janela, gera o link assinado e oferece WhatsApp / PDF / copiar
    // cliente (opcional): { id, name, phone, opportunityId, modelSlug } quando a proposta sai do cadastro do cliente
    async function gerarProposta({ versionId, price, financing, rival, precoRival, nota, cliente, economia } = {}) {
        let precos = [];
        try { precos = await App.api("/api/market/prices"); } catch (erro) { return UI.erro(erro); }
        const nossas = precos.filter(v => v.own && v.soldInBrazil);
        // Sem versão escolhida (ex.: veio do cliente): começa pelo modelo de interesse
        if (!versionId) versionId = (nossas.find(v => v.slug === cliente?.modelSlug) || nossas[0])?.versionId;
        let nossa = precos.find(v => v.versionId === Number(versionId));
        if (!nossa) return UI.erro("Escolha uma versão da nossa marca.");
        const escolherVersao = Boolean(cliente) && !financing && price == null;
        const rivais = precos.filter(v => !v.own);
        let sugerido = rival ? Number(rival) : null;
        if (!sugerido) try { sugerido = (await App.api(`/api/compare/suggest/${encodeURIComponent(nossa.slug)}`)).versions?.find(id => rivais.some(r => r.versionId === id)); } catch { /* sem sugestão */ }
        const meuZap = localStorage.getItem("cypher:meuWhatsapp") || "";

        const fundo = document.createElement("div");
        fundo.className = "modal-fundo";
        fundo.innerHTML = `<form class="modal modal-largo" role="dialog" aria-modal="true" aria-labelledby="tituloProposta" novalidate>
            <p class="eyebrow">Simulação para o cliente</p>
            <h2 id="tituloProposta">${e(nossa.brand)} ${e(nossa.version)} · ${App.moeda(price ?? nossa.price)}</h2>
            ${escolherVersao ? `<div class="form-grade" style="margin-top:14px">
                <div class="campo"><label for="pVersao">Versão</label><select class="input" id="pVersao">${nossas.map(v => `<option value="${v.versionId}" ${v.versionId === nossa.versionId ? "selected" : ""}>${e(v.brand)} ${e(v.version)}${v.price ? ` · ${App.moeda(v.price)}` : ""}</option>`).join("")}</select></div>
                <div class="campo"><label for="pPreco">Preço da simulação (R$)</label><input class="input" id="pPreco" inputmode="decimal" placeholder="Tabela: ${e(App.moeda(nossa.price))}"></div>
            </div>` : ""}
            ${economia && typeof CustoUso !== "undefined" ? `<p class="muted" style="margin-top:4px">Com a economia estimada: ${App.moeda(CustoUso.calcular(economia).economiaMes)} por mês contra o carro atual.</p>` : ""}
            <p class="muted" style="margin-top:4px">${financing ? `Com a simulação: entrada ${App.moeda((financing.entrada || 0) + (financing.usado || 0))}, ${financing.prazo}x a ${String(financing.taxa).replace(".", ",")}% a.m.` : "Sem simulação de financiamento (gere pela Calculadora para incluir)."}</p>
            ${nossa.priceStatus !== "OFICIAL" ? '<div class="aviso-faixa" style="margin:14px 0 0">O preço desta versão ainda não está confirmado. A simulação vai sair com o aviso "valores sujeitos a confirmação".</div>' : ""}
            <div class="form-grade" style="margin-top:16px">
                <div class="campo"><label for="pNome">Nome do cliente *</label><input class="input" id="pNome" maxlength="80" required autocomplete="off" value="${e(cliente?.name || "")}"></div>
                <div class="campo"><label for="pTel">WhatsApp do cliente</label><input class="input" id="pTel" inputmode="tel" placeholder="(11) 99999-9999" autocomplete="off" value="${e(cliente?.phone || "")}"></div>
                <div class="campo"><label for="pRival">Comparar com</label><select class="input" id="pRival">
                    <option value="">Sem comparativo</option>
                    ${rivais.map(r => `<option value="${r.versionId}" ${r.versionId === sugerido ? "selected" : ""}>${e(r.brand)} ${e(r.version)}</option>`).join("")}
                </select></div>
                <div class="campo"><label for="pValidade">Validade</label><select class="input" id="pValidade">
                    <option value="3">3 dias</option><option value="7" selected>7 dias</option><option value="15">15 dias</option><option value="30">30 dias</option></select></div>
                <div class="campo"><label for="pMeu">Seu WhatsApp (aparece na simulação)</label><input class="input" id="pMeu" inputmode="tel" value="${e(meuZap)}" placeholder="(11) 99999-9999"></div>
            </div>
            <div class="campo" style="margin-top:14px"><label for="pObs">Observação (opcional)</label><textarea class="input" id="pObs" maxlength="300" rows="2" placeholder="Ex.: inclui carregador de parede e primeira revisão.">${e(nota || "")}</textarea></div>
            <div class="modal-acoes">
                <button type="button" class="btn btn-ghost" data-fechar>Cancelar</button>
                <button type="submit" class="btn btn-primario">Gerar simulação</button>
            </div>
        </form>`;
        document.body.appendChild(fundo);
        const form = fundo.querySelector("form");
        const fechar = () => fundo.remove();
        fundo.addEventListener("click", ev => { if (ev.target === fundo || ev.target.closest("[data-fechar]")) fechar(); });
        document.addEventListener("keydown", function esc(ev) { if (ev.key === "Escape") { fechar(); document.removeEventListener("keydown", esc); } });
        form.querySelector(cliente ? "#pRival" : "#pNome").focus();
        form.querySelector("#pVersao")?.addEventListener("change", ev => {
            nossa = precos.find(v => v.versionId === Number(ev.target.value));
            form.querySelector("#tituloProposta").textContent = `${nossa.brand} ${nossa.version} · ${App.moeda(nossa.price)}`;
            form.querySelector("#pPreco").placeholder = `Tabela: ${App.moeda(nossa.price)}`;
        });

        const precoDigitado = () => {
            const t = (form.querySelector("#pPreco")?.value || "").replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, "");
            return t ? Number(t) : undefined;
        };
        form.addEventListener("submit", async ev => {
            ev.preventDefault();
            const $ = id => form.querySelector(id);
            if (!$("#pNome").value.trim()) { $("#pNome").focus(); return UI.erro("Informe o nome do cliente."); }
            localStorage.setItem("cypher:meuWhatsapp", $("#pMeu").value.trim());
            const botao = form.querySelector('[type="submit"]');
            botao.disabled = true; botao.textContent = "Gerando…";
            try {
                const r = await App.api("/api/proposals", { method: "POST", body: {
                    versionId: nossa.versionId, price: precoDigitado() ?? price, financing, economia,
                    customerId: cliente?.id, opportunityId: cliente?.opportunityId,
                    clientName: $("#pNome").value, clientPhone: $("#pTel").value,
                    competitorVersionId: $("#pRival").value ? Number($("#pRival").value) : undefined,
                    // oferta do concorrente vale só para o concorrente escolhido na contraproposta
                    competitorPrice: precoRival && Number($("#pRival").value) === Number(rival) ? precoRival : undefined,
                    validityDays: Number($("#pValidade").value), sellerPhone: $("#pMeu").value, note: $("#pObs").value
                } });
                mostrarLink(form, r);
                document.dispatchEvent(new CustomEvent("proposta-gerada", { detail: r }));
            } catch (erro) {
                UI.erro(erro);
                botao.disabled = false; botao.textContent = "Gerar simulação";
            }
        });
    }

    function mostrarLink(form, r) {
        const p = r.proposta;
        const link = location.origin + r.url;
        const primeiro = p.cliente.nome.split(" ")[0];
        const msg = `Olá, ${primeiro}! Aqui está a sua simulação do ${p.veiculo.marca} ${p.veiculo.versao.startsWith(p.veiculo.modelo) ? p.veiculo.versao : p.veiculo.modelo + " " + p.veiculo.versao}, válida até ${App.data(p.validaAte)}:\n${link}`;
        const tel = p.cliente.telefone ? (p.cliente.telefone.length <= 11 ? "55" + p.cliente.telefone : p.cliente.telefone) : "";
        const zap = `https://wa.me/${tel}?text=${encodeURIComponent(msg)}`;
        form.innerHTML = `
            <p class="eyebrow">Simulação nº ${e(p.n)}</p>
            <h2>Pronta para ${e(p.cliente.nome)}</h2>
            <p class="muted" style="margin-top:4px">Válida até ${App.data(p.validaAte)}. O link abre no celular do cliente sem precisar de login.</p>
            <div class="senha-campo" style="margin-top:16px">
                <input class="input" value="${e(link)}" readonly aria-label="Link da simulação" onclick="this.select()">
                <button type="button" class="btn" data-copiar="${e(link)}">Copiar</button>
            </div>
            <div class="proposta-acoes">
                <a class="btn btn-primario" href="${e(zap)}" target="_blank" rel="noopener">Enviar no WhatsApp</a>
                <a class="btn" href="${e(r.url)}&imprimir=1" target="_blank" rel="noopener">Baixar PDF</a>
                <a class="btn" href="${e(r.url)}" target="_blank" rel="noopener">Ver simulação</a>
            </div>
            ${r.customerId && !location.pathname.startsWith("/cliente") ? `<p class="fonte" style="margin-top:12px">${r.novoCliente ? "O cliente foi cadastrado e" : "A simulação"} já está no funil de vendas: <a class="link-seta" href="/cliente.html?id=${r.customerId}">abrir cliente</a></p>` : ""}
            <div class="modal-acoes"><button type="button" class="btn btn-ghost" data-fechar>Fechar</button></div>`;
        // Enviou pelo WhatsApp: fica registrado na linha do tempo do cliente
        if (r.customerId) form.querySelector(".proposta-acoes .btn-primario").addEventListener("click", () => {
            App.api(`/api/customers/${r.customerId}/events`, { method: "POST", body: { kind: "MENSAGEM", text: `WhatsApp: simulação nº ${p.n} enviada` } }).catch(() => {});
        });
    }

    // Botões "Copiar texto" em qualquer lugar da página
    document.addEventListener("click", async ev => {
        const botao = ev.target.closest("[data-copiar]");
        if (!botao) return;
        try { await navigator.clipboard.writeText(botao.dataset.copiar); UI.sucesso(botao.dataset.copiar.startsWith("http") ? "Link copiado." : "Texto copiado."); }
        catch { UI.erro("Não foi possível copiar."); }
    });

    return { cardVeiculo, resultadoBusca, argumento, gerarProposta };
})();
