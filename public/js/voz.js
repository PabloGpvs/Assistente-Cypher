// Busca por voz: botão de microfone ao lado de uma caixa de texto. Usa o reconhecimento de voz do
// próprio navegador (Chrome, Edge, Android e iPhone), em português; sem custo e sem servidor.
// Quando o navegador não tem ditado (Firefox, Brave, Opera) ou o microfone está bloqueado, o botão
// explica o que fazer, incluindo o ditado do próprio Windows (Win + H) e o microfone do teclado do celular.
// Voz.ligar(campo, { antesDe, aoTerminar, classe }) — antesDe: elemento antes do qual o botão entra.

const Voz = (() => {
    const Reconhecimento = window.SpeechRecognition || window.webkitSpeechRecognition;
    const ICONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6"/></svg>';

    const celular = () => matchMedia("(pointer: coarse)").matches;
    const iphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
    const windows = () => /Windows/.test(navigator.userAgent);
    // Brave e Opera mostram o recurso, mas o serviço de voz não responde neles
    const navegadorSemDitado = () => Boolean(navigator.brave) || /OPR\/|Opera/.test(navigator.userAgent);

    function plano_b() {
        if (celular()) return "Toque na caixa de texto e use o microfone do teclado do celular.";
        if (windows()) return "Ou clique na caixa de texto e aperte Win + H para ditar pelo Windows.";
        return "Ou use o Chrome ou o Edge.";
    }

    function explicar(motivo) {
        const textos = {
            "sem-suporte": `Este navegador não tem ditado. Abra o Cypher no Chrome ou no Edge. ${plano_b()}`,
            "inseguro": `O microfone só funciona pelo endereço https do Cypher (ou em localhost no computador). ${plano_b()}`,
            "network": `O ditado deste navegador não respondeu. Confira a internet ou abra no Chrome ou no Edge. ${plano_b()}`,
            "not-allowed": iphone()
                ? "O microfone está bloqueado. No iPhone: Ajustes > Safari > Microfone > Permitir, e ative o Ditado em Ajustes > Geral > Teclado."
                : "O navegador bloqueou o microfone. Clique no cadeado ao lado do endereço do site, em Microfone, escolha Permitir e tente de novo.",
            "service-not-allowed": iphone()
                ? "Ative o Ditado do iPhone em Ajustes > Geral > Teclado e tente de novo."
                : `O navegador não liberou o serviço de voz. ${plano_b()}`,
            "audio-capture": `Não achei um microfone funcionando neste aparelho. ${plano_b()}`,
            "nao-comecou": `O ditado não começou. Feche outros apps que usam o microfone e tente de novo. ${plano_b()}`
        };
        UI.erro(textos[motivo] || `Não consegui ouvir. Tente de novo. ${plano_b()}`);
    }

    function ligar(campo, { antesDe, aoTerminar, classe = "" } = {}) {
        if (!campo) return null;
        const botao = document.createElement("button");
        botao.type = "button";
        botao.className = `btn-voz ${classe}`.trim();
        botao.title = "Falar a pergunta";
        botao.setAttribute("aria-label", "Falar a pergunta");
        botao.innerHTML = ICONE;
        (antesDe?.parentNode || campo.parentNode).insertBefore(botao, antesDe || campo.nextSibling);

        let rec = null, texto = "", inicial = "", deuErro = false, vigia = null;
        const parar = () => { try { rec?.stop(); } catch { /* já parou */ } };
        const desligar = () => {
            clearTimeout(vigia);
            botao.classList.remove("ouvindo");
            botao.title = "Falar a pergunta";
            campo.placeholder = campo.dataset.placeholderVoz || "";
            rec = null;
        };

        botao.addEventListener("click", () => {
            if (rec) return parar();
            if (!Reconhecimento || navegadorSemDitado()) { campo.focus(); return explicar("sem-suporte"); }
            if (!window.isSecureContext) { campo.focus(); return explicar("inseguro"); }

            rec = new Reconhecimento();
            rec.lang = "pt-BR";
            rec.interimResults = true;
            rec.continuous = false;
            rec.maxAlternatives = 1;
            texto = "";
            deuErro = false;
            inicial = campo.value.trim();
            botao.classList.add("ouvindo");
            botao.title = "Ouvindo… toque para parar";
            campo.dataset.placeholderVoz ??= campo.placeholder;
            campo.placeholder = "Pode falar…";

            // Se o navegador nem começar a ouvir em alguns segundos, avisa em vez de ficar parado
            let comecou = false;
            rec.onstart = () => { comecou = true; };
            rec.onaudiostart = () => { comecou = true; };
            vigia = setTimeout(() => {
                if (comecou || !rec) return;
                deuErro = true;
                try { rec.abort(); } catch { /* nada */ }
                desligar();
                explicar("nao-comecou");
            }, 6000);

            rec.onresult = ev => {
                texto = [...ev.results].map(r => r[0].transcript).join(" ").trim();
                campo.value = inicial ? `${inicial} ${texto}` : texto;
                campo.dispatchEvent(new Event("input", { bubbles: true }));
            };
            rec.onerror = ev => {
                deuErro = true;
                if (ev.error === "aborted") return;
                if (ev.error === "no-speech") UI.info("Não ouvi nada. Toque no microfone e fale de novo.");
                else explicar(ev.error);
            };
            rec.onend = () => {
                const ativo = rec;
                desligar();
                if (!ativo) return;
                if (texto) aoTerminar?.(campo.value.trim());
                else if (!deuErro) UI.info("Não entendi. Toque no microfone e fale de novo, perto do aparelho.");
            };
            try { rec.start(); }
            catch { deuErro = true; desligar(); explicar("nao-comecou"); }
        });
        return botao;
    }

    return { ligar, disponivel: Boolean(Reconhecimento) };
})();
