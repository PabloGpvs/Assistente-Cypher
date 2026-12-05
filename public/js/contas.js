// Peças reutilizadas nas telas de conta: campo de senha com mostrar/gerar,
// medidor de força, validação igual à do servidor e janela de credenciais.

const Contas = (() => {
    const PERFIS = {
        VENDEDOR: "Consulta veículos, compara, usa o assistente e a calculadora.",
        GERENTE: "Tudo do vendedor + cadastra catálogo, preços, argumentos e mercado.",
        DIRETOR: "O mesmo que o gerente, nas duas lojas (troca pela aba do menu).",
        ADMIN: "Acesso total, inclusive criar contas e alterar perfis."
    };

    // Mesma regra de src/modules/shared/password.js
    function problemaSenha(s) {
        s = String(s || "");
        if (s.length < 8) return "A senha precisa ter pelo menos 8 caracteres.";
        if (s.length > 72) return "A senha pode ter no máximo 72 caracteres.";
        if (!/[A-Za-z]/.test(s) || !/[0-9]/.test(s)) return "A senha precisa ter letras e números.";
        return null;
    }

    function gerarSenha() {
        const todos = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        const bloco = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), n => todos[n % todos.length]).join("");
        let s;
        do { s = `${bloco()}-${bloco()}-${bloco()}`; } while (problemaSenha(s));
        return s;
    }

    // 0 a 4
    function forca(s) {
        s = String(s || "");
        let p = 0;
        if (s.length >= 8) p++;
        if (s.length >= 12) p++;
        if (/[a-z]/.test(s) && /[A-Z]/.test(s)) p++;
        if (/[0-9]/.test(s) && /[^A-Za-z0-9]/.test(s)) p++;
        return problemaSenha(s) ? Math.min(p, 1) : Math.max(p, 2);
    }

    // HTML de um campo de senha. gerar: mostra o botão "Gerar".
    function campoSenha(id, rotulo, { gerar = false, medidor = false, autocomplete = "new-password" } = {}) {
        return `<div class="campo"><label for="${id}">${rotulo}</label>
            <div class="senha-campo">
                <input class="input" id="${id}" type="password" autocomplete="${autocomplete}" maxlength="72">
                <button type="button" class="btn btn-sm btn-ghost" data-ver="${id}" title="Mostrar ou esconder">Ver</button>
                ${gerar ? `<button type="button" class="btn btn-sm" data-gerar="${id}">Gerar</button>` : ""}
            </div>
            ${medidor ? `<div class="forca"><span data-forca="${id}"></span></div><span class="fonte" data-forca-texto="${id}">Mín. 8 caracteres, com letras e números.</span>` : ""}
        </div>`;
    }

    // Liga os botões Ver/Gerar e o medidor dentro de raiz. aoGerar(id, senha) é opcional.
    function ligarSenhas(raiz, aoGerar) {
        raiz.querySelectorAll("[data-ver]").forEach(b => b.addEventListener("click", () => {
            const el = document.getElementById(b.dataset.ver);
            el.type = el.type === "password" ? "text" : "password";
            b.textContent = el.type === "password" ? "Ver" : "Ocultar";
        }));
        raiz.querySelectorAll("[data-gerar]").forEach(b => b.addEventListener("click", () => {
            const el = document.getElementById(b.dataset.gerar);
            el.value = gerarSenha();
            el.type = "text";
            const ver = raiz.querySelector(`[data-ver="${b.dataset.gerar}"]`);
            if (ver) ver.textContent = "Ocultar";
            el.dispatchEvent(new Event("input"));
            aoGerar?.(b.dataset.gerar, el.value);
        }));
        raiz.querySelectorAll("[data-forca]").forEach(barra => {
            const el = document.getElementById(barra.dataset.forca);
            const texto = raiz.querySelector(`[data-forca-texto="${barra.dataset.forca}"]`);
            el.addEventListener("input", () => {
                const n = el.value ? forca(el.value) : 0;
                const cores = ["var(--line)", "var(--danger)", "var(--warn)", "var(--ok)", "var(--ok)"];
                barra.style.width = `${n * 25}%`;
                barra.style.background = cores[n];
                texto.textContent = !el.value ? "Mín. 8 caracteres, com letras e números." : problemaSenha(el.value) || ["", "Fraca", "Razoável", "Boa", "Forte"][n];
            });
        });
    }

    // Mostra e-mail + senha para o admin copiar e entregar à pessoa
    function mostrarCredenciais({ titulo, nome, email, senha, troca }) {
        const texto = `Assistente Cypher\nEndereço: ${location.origin}\nE-mail: ${email}\nSenha: ${senha}`;
        const fundo = document.createElement("div");
        fundo.className = "modal-fundo";
        fundo.innerHTML = `<div class="modal" role="dialog" aria-modal="true">
            <h2>${App.escapar(titulo)}</h2>
            <p class="muted" style="margin-top:6px">Entregue estes dados a <strong>${App.escapar(nome)}</strong>. A senha não será mostrada de novo.</p>
            <div class="credencial">${App.escapar(texto)}</div>
            ${troca ? '<p class="fonte">No primeiro acesso, o sistema vai pedir para a pessoa criar uma senha própria.</p>' : ""}
            <div class="modal-acoes"><button class="btn" data-copiar>Copiar</button><button class="btn btn-primario" data-ok>Pronto</button></div>
        </div>`;
        document.body.appendChild(fundo);
        fundo.querySelector("[data-copiar]").addEventListener("click", async () => {
            try { await navigator.clipboard.writeText(texto); UI.sucesso("Copiado."); }
            catch { UI.erro("Não foi possível copiar. Selecione o texto e copie manualmente."); }
        });
        return new Promise(resolve => fundo.querySelector("[data-ok]").addEventListener("click", () => { fundo.remove(); resolve(); }));
    }

    return { PERFIS, problemaSenha, gerarSenha, forca, campoSenha, ligarSenhas, mostrarCredenciais };
})();
