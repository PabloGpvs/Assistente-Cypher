// Resposta do Assistente formatada: a mesma na tela do Assistente IA e na busca do Início.
// Depende de js/app.js.

const RespostaIA = (() => {
    const e = t => App.escapar(t);

    // Negrito **texto**, o "Resposta:" em destaque, títulos de seção, marcadores, ranking numerado e as citações [1], [2]
    function formatarIA(texto) {
        return e(texto)
            .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
            .replace(/^<strong>Resposta:<\/strong>\s*(.+)$/gm, '<span class="msg-resumo"><strong>Resposta:</strong> $1</span>')
            .replace(/^<strong>([^<]+)<\/strong>$/gm, '<span class="msg-secao">$1</span>')
            .replace(/^• /gm, '<span class="msg-bullet" aria-hidden="true"></span>')
            .replace(/^(\d{1,2})\. (?=<strong>)/gm, '<span class="msg-num">$1</span>')
            .replace(/\[(\d+)\]/g, '<sup class="msg-ref">$1</sup>');
    }

    // Fontes recolhidas num item só ("3 fontes"); abertas quando a resposta são os próprios trechos
    function fontesIA(lista, aberto) {
        if (!lista.length) return "";
        return `<details class="msg-fontes-grupo" ${aberto ? "open" : ""}><summary>${lista.length} ${lista.length === 1 ? "fonte" : "fontes"}</summary><div class="msg-fontes">${lista.map(f => `
            <details ${aberto ? "open" : ""}><summary><span class="tag">${f.n}</span><strong>${e(f.title)}</strong> ${App.selo(f.status)}
            <span class="fonte">${f.url ? `<a class="fonte-link" href="${e(f.url)}" target="_blank" rel="noopener">${e(f.source)} ↗</a>` : e(f.source || "Fonte não informada")}${f.updatedAt ? " · " + App.data(f.updatedAt) : ""}</span></summary>
            <p>${e(f.text)}</p></details>`).join("")}</div></details>`;
    }

    // O texto para o vendedor e, em destaque, a frase pronta para o cliente (com Copiar)
    function respostaIA(r) {
        let corpo = String(r.answer || ""), frase = null;
        const m = corpo.match(/\n*Como falar com o cliente:\s*[“"]?([\s\S]+?)[”"]?\s*$/i);
        if (m) { frase = m[1].trim(); corpo = corpo.slice(0, m.index); }
        return `<div class="msg-corpo">${formatarIA(corpo.trim())}</div>`
            + (frase ? `<div class="msg-cliente"><div class="msg-cliente-topo"><span>Como falar com o cliente</span>
                <button type="button" class="msg-copiar" data-copiar="${e(frase)}">Copiar</button></div><p>${formatarIA(frase)}</p></div>` : "")
            + fontesIA(r.sources || [], r.mode === "base");
    }

    return { formatar: formatarIA, html: respostaIA };
})();
