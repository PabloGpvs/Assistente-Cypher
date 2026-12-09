// Busca por voz: botão de microfone ao lado de uma caixa de texto. Usa o reconhecimento de voz do
// próprio navegador (Chrome, Edge, Android e iPhone), em português; sem custo e sem servidor.
// No navegador sem suporte (ex.: Firefox) o botão não aparece.
// Voz.ligar(campo, { antesDe, aoTerminar }) — antesDe: elemento antes do qual o botão entra.

const Voz = (() => {
    const Reconhecimento = window.SpeechRecognition || window.webkitSpeechRecognition;
    const ICONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6"/></svg>';

    function ligar(campo, { antesDe, aoTerminar, classe = "" } = {}) {
        if (!Reconhecimento || !campo) return null;
        const botao = document.createElement("button");
        botao.type = "button";
        botao.className = `btn-voz ${classe}`.trim();
        botao.title = "Falar a pergunta";
        botao.setAttribute("aria-label", "Falar a pergunta");
        botao.innerHTML = ICONE;
        (antesDe?.parentNode || campo.parentNode).insertBefore(botao, antesDe || campo.nextSibling);

        let rec = null, texto = "", inicial = "";
        const parar = () => { try { rec?.stop(); } catch { /* já parou */ } };

        botao.addEventListener("click", () => {
            if (rec) return parar();
            rec = new Reconhecimento();
            rec.lang = "pt-BR";
            rec.interimResults = true;
            rec.continuous = false;
            texto = "";
            inicial = campo.value.trim();
            botao.classList.add("ouvindo");
            botao.title = "Ouvindo… toque para parar";
            campo.dataset.placeholderVoz ??= campo.placeholder;
            campo.placeholder = "Pode falar…";

            rec.onresult = ev => {
                texto = [...ev.results].map(r => r[0].transcript).join(" ").trim();
                campo.value = inicial ? `${inicial} ${texto}` : texto;
                campo.dispatchEvent(new Event("input", { bubbles: true }));
            };
            rec.onerror = ev => {
                if (ev.error === "not-allowed" || ev.error === "service-not-allowed") UI.erro("Libere o microfone para o Cypher nas permissões do navegador.");
                else if (ev.error === "no-speech") UI.info("Não ouvi nada. Toque no microfone e fale de novo.");
                else if (ev.error !== "aborted") UI.erro("Não consegui ouvir. Tente de novo.");
            };
            rec.onend = () => {
                botao.classList.remove("ouvindo");
                botao.title = "Falar a pergunta";
                campo.placeholder = campo.dataset.placeholderVoz || "";
                rec = null;
                if (texto) aoTerminar?.(campo.value.trim());
            };
            try { rec.start(); } catch { rec = null; botao.classList.remove("ouvindo"); }
        });
        return botao;
    }

    return { ligar, disponivel: Boolean(Reconhecimento) };
})();
