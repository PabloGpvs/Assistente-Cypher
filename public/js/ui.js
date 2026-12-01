// Avisos (toasts) e janela de confirmação, no lugar de alert() e confirm().

const UI = (() => {
    let pilha;

    function container() {
        if (!pilha) {
            pilha = document.createElement("div");
            pilha.className = "toast-stack";
            pilha.setAttribute("aria-live", "polite");
            document.body.appendChild(pilha);
        }
        return pilha;
    }

    function aviso(mensagem, tipo = "info") {
        const toast = document.createElement("div");
        toast.className = `toast toast-${tipo}`;
        toast.setAttribute("role", tipo === "erro" ? "alert" : "status");
        toast.innerHTML = `<span class="toast-icon">${{ sucesso: "✓", erro: "!", info: "i" }[tipo]}</span><span class="toast-text"></span>`;
        toast.querySelector(".toast-text").textContent = mensagem;
        container().appendChild(toast);
        setTimeout(() => { toast.classList.add("saindo"); setTimeout(() => toast.remove(), 250); }, tipo === "erro" ? 6000 : 3500);
    }

    const sucesso = m => aviso(m, "sucesso");
    const erro = m => aviso(m instanceof Error ? m.message : m, "erro");
    const info = m => aviso(m, "info");

    function confirmar(mensagem, { textoOk = "Confirmar", perigo = false } = {}) {
        return new Promise(resolve => {
            const fundo = document.createElement("div");
            fundo.className = "modal-fundo";
            fundo.innerHTML = `<div class="modal" role="dialog" aria-modal="true">
                <p></p>
                <div class="modal-acoes">
                    <button class="btn btn-ghost" data-r="0">Cancelar</button>
                    <button class="btn ${perigo ? "btn-perigo" : "btn-primario"}" data-r="1">${textoOk}</button>
                </div></div>`;
            fundo.querySelector("p").textContent = mensagem;
            fundo.addEventListener("click", e => {
                const r = e.target.dataset.r;
                if (r !== undefined || e.target === fundo) { fundo.remove(); resolve(r === "1"); }
            });
            document.body.appendChild(fundo);
            fundo.querySelector('[data-r="1"]').focus();
        });
    }

    return { aviso, sucesso, erro, info, confirmar };
})();
