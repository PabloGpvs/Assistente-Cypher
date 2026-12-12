// Copiloto do WhatsApp: transforma a resposta do Assistente em texto pronto para o cliente.
// Cópia de public/js/copiloto.js (o mesmo texto que a tela Copiloto do Cypher usa).

const Copiloto = (() => {
    // Mensagem copiada do WhatsApp às vezes vem com "[10:01, 07/12/2026] Maria: " na frente
    function limparPergunta(texto) {
        return String(texto || "")
            .replace(/^\s*\[[^\]]{4,40}\]\s*[^:\n]{1,60}:\s*/gm, "")
            .replace(/https?:\/\/\S+/g, "")
            .trim()
            .slice(0, 1000);
    }

    // Markdown do Assistente -> formatação do WhatsApp; sem as marcas de fonte [1], [2]
    function paraWhatsApp(texto) {
        return String(texto || "")
            .replace(/\*\*(.+?)\*\*/g, "*$1*")
            .replace(/\s?\[\d+(?:,\s*\d+)*\]/g, "")
            .replace(/^#+\s*/gm, "")
            .replace(/[ \t]+\n/g, "\n")
            .trim();
    }

    // { frase, texto, trechos }: frase = "Como falar com o cliente" (quando houver);
    // texto = a resposta inteira já no formato do WhatsApp; trechos = sem resposta pronta, os trechos da base
    function sugestoes(resposta) {
        const answer = String(resposta?.answer || "");
        let frase = null;
        const m = answer.match(/Como falar com o cliente:\s*[“"]?([\s\S]+?)[”"]?\s*$/i);
        if (m) frase = paraWhatsApp(m[1]);
        const corpo = m ? answer.slice(0, m.index) : answer;
        const pronta = resposta?.mode !== "base";
        return {
            pronta,
            frase,
            texto: pronta ? paraWhatsApp(corpo) : "",
            trechos: pronta ? [] : (resposta?.sources || []).slice(0, 3).map(f => ({ titulo: f.title, texto: paraWhatsApp(f.text), fonte: f.source, status: f.status })),
            fontes: (resposta?.sources || []).map(f => f.source).filter(Boolean)
        };
    }

    // Vale a pena sugerir sozinho? (perguntas e assuntos de carro; "ok", "bom dia" não)
    const ASSUNTOS = /\?|autonom|bateria|recarg|carreg|pre[çc]o|valor|quanto|custa|garanti|consumo|\bkm\b|financ|entrada|parcel|cor(es)?\b|vers[aã]o|porta-?malas|test ?drive|revis|seguro|ipva|pcd|pot[eê]ncia|ficha|compar|diferen|h[ií]brid|el[eé]tric|wallbox|troca|usado/i;
    const pareceDuvida = texto => ASSUNTOS.test(String(texto || ""));

    // Cortesia que pede retribuição: agradecimento, "bom dia", "tudo bem?", desculpa, elogio, despedida, votos.
    // "ok" e "blz" sozinhos não (não precisam de resposta).
    const CORTESIA = /obrigad|brigad|valeu|vlw|agrade[cç]|grat[oa]\b|bom dia|boa tarde|boa noite|tudo (bem|bom|certo|joia)\s*\?|como (vai|voc[eê] est)|desculp|perd[aã]o|foi mal|atencios|atendimento|me ajudou|parab[eé]ns|tchau|at[eé] (mais|logo|amanh|segunda|breve|a pr[oó]xima)|abra[cç]o|bom (fim|final) de semana|bom fds|bom (trabalho|descanso|domingo|feriado)|boa (semana|sexta|folga|viagem)|com deus|aben[cç]o|feliz (natal|ano)|boas festas|vou pensar|te (retorno|aviso)/i;
    const pedeRetribuicao = texto => CORTESIA.test(String(texto || ""));

    return { limparPergunta, paraWhatsApp, sugestoes, pareceDuvida, pedeRetribuicao };
})();
