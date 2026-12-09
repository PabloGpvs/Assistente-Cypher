// Peças de clientes usadas em várias telas: telefone, WhatsApp, datas, janela e o cadastro rápido.
// Depende de js/app.js e js/ui.js.

const CRM = (() => {
    const e = t => App.escapar(t);
    let cacheMeta = null;
    const meta = () => (cacheMeta ||= App.api("/api/crm/meta"));

    // Telefone e WhatsApp
    const fone = d => {
        if (!d) return "";
        return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : d;
    };
    const zap = (d, texto = "") => `https://wa.me/${d ? (d.length <= 11 ? "55" + d : d) : ""}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;

    function ha(iso) {
        const min = Math.round((Date.now() - new Date(iso)) / 60000);
        if (min < 1) return "agora";
        if (min < 60) return `há ${min} min`;
        const h = Math.round(min / 60);
        if (h < 24) return `há ${h} h`;
        const dias = Math.round(h / 24);
        return dias === 1 ? "ontem" : `há ${dias} dias`;
    }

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

    // Cliente (nome e WhatsApp). dados: { id, name, phone } para editar; sem id, cadastra.
    function formCliente(dados = {}, { aoSalvar } = {}) {
        const editando = Boolean(dados.id);
        const j = janela(`
            <p class="eyebrow">${editando ? "Editar cliente" : "Novo cliente"}</p>
            <h2>${editando ? e(dados.name) : "Quem você está atendendo?"}</h2>
            <div class="form-grade" style="margin-top:16px">
                <div class="campo"><label for="cNome">Nome *</label><input class="input" id="cNome" maxlength="80" autocomplete="off" required value="${e(dados.name || "")}"></div>
                <div class="campo"><label for="cTel">WhatsApp</label><input class="input" id="cTel" inputmode="tel" placeholder="(11) 99999-9999" autocomplete="off" value="${e(fone(dados.phone))}"></div>
            </div>
            <div class="modal-acoes">
                <button type="button" class="btn btn-ghost" data-fechar>Cancelar</button>
                <button type="submit" class="btn btn-primario">${editando ? "Salvar" : "Cadastrar"}</button>
            </div>`);

        aoEnviar(j.form, async () => {
            if (!j.$("#cNome").value.trim()) { j.$("#cNome").focus(); throw new Error("Informe o nome do cliente."); }
            const body = { name: j.$("#cNome").value, phone: j.$("#cTel").value };
            try {
                const c = await App.api(editando ? `/api/customers/${dados.id}` : "/api/customers", { method: editando ? "PUT" : "POST", body });
                j.fechar();
                UI.sucesso(editando ? "Dados salvos." : `${c.name.split(" ")[0]} cadastrado.`);
                (aoSalvar || (x => { location.href = `/cliente.html?id=${x.id}`; }))(c);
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
    const novoCliente = ({ aoCriar } = {}) => formCliente({}, { aoSalvar: aoCriar });

    return { meta, fone, zap, ha, janela, formCliente, novoCliente };
})();
