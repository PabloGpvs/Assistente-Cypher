// Cortesia: entende agradecimento, cumprimento, "tudo bem?", desculpa, elogio, despedida e votos
// ("bom fim de semana") e retribui no mesmo tom. Também percebe quando a pessoa escreve de um jeito
// formal ("Boa tarde, gostaria de saber...") para a resposta não sair cheia de gíria.
// Vale para o cliente (Copiloto) e para o vendedor (Assistente IA e caixa de dúvida do Copiloto). Sem IA paga.

const sortear = lista => lista[Math.floor(Math.random() * lista.length)];

// Minúsculas e sem acento, letra por letra (mantém as posições do texto original para recortar)
const semAcento = t => [...String(t || "")].map(ch => {
    const n = ch.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    return n.length === 1 ? n : ch.toLowerCase().slice(0, 1) || " ";
}).join("");

const ALVO = "(?:pela|pelo|pelas|pelos|a|o) (?:atencao|ajuda|informac\\w*|retorno|paciencia|explicac\\w*|resposta|disponibilidade|carinho|conversa|forca|tudo|atendimento)";
const PADROES = {
    agradecimento: new RegExp(`(?:muito |mt |mto |mtt |desde ja |de novo )?\\b(?:obrigad[oa]s?|obgd?|brigad[oa]|valeu+|vlw+|agradec\\w*|grat[oa]|thanks?|tmj|tamo junto)\\b(?:,? (?:muito|demais|mesmo|viu|de verdade|de coracao))?(?:,? ${ALVO})?`, "g"),
    periodo: /\b(bom dia|boa tarde|boa noite)\b/g,
    oi: /^\s*(oi+e?|ola+|opa+|e ai|eai|eae|salve|fala)\b/g,
    comoVai: /\b(tudo (?:bem|bom|certo|joia|tranquilo|ok|em paz)|td (?:bem|bom|certo)|como (?:vai|vc esta|voce esta|esta|voce vai|tem passado)|beleza(?= ?\?))(?: (?:com|contigo) (?:voce|vc))?(?: ?\?)?(?: ?e (?:com )?(?:voce|vc)\??)?/g,
    desculpa: /\b(desculp\w*(?: (?:a|pela) demora| o incomodo| qualquer coisa)?|perdao(?: (?:a|pela) demora)?|foi mal(?: (?:a|pela) demora)?|me perdoe|sinto muito pela demora)\b/g,
    elogio: /\b((?:voce|vc) (?:e|foi|e muito|foi muito) (?:atencios[oa]|educad[oa]|demais|top|otim[oa]|muito bo[am]|um amor|show)|(?:muito|super|bem) atencios[oa]|atendimento (?:otimo|excelente|nota (?:10|mil)|maravilhoso|top|show)|(?:adorei|gostei (?:muito )?d)o (?:seu )?atendimento|me ajudou (?:muito|demais|bastante)|ajudou (?:muito|demais)|parabens(?: pelo atendimento)?)\b/g,
    retorno: /\b(vou pensar(?: com calma)?|(?:te|lhe) (?:retorno|aviso|falo|dou um retorno)|retorno (?:depois|amanha|em breve|mais tarde)|vou (?:conversar|falar|ver) com (?:minha|meu|a|o) \w+|(?:qualquer coisa|qlq coisa) (?:eu )?(?:te |lhe )?(?:chamo|falo|aviso)|depois (?:te )?falo)\b/g,
    desejo: /\b(bom (?:fim de semana|final de semana|fds|trabalho|descanso|domingo|feriado|sabado)|boa (?:semana|sexta|folga|viagem)|(?:fique|fica) com deus|deus (?:te |lhe )?abencoe|feliz (?:natal|ano novo)|boas festas)\b(?: (?:pra|para) (?:voce|vc|vcs)(?: tambem)?)?/g,
    despedida: /\b(tchau+|ate (?:mais|logo|amanha|segunda|breve|a proxima|depois|ja)|falou|abracos?|abs|bjs|beijos?)\b/g,
    retribuido: /\b((?:pra|para) (?:voce|vc) tambem|igualmente|(?:voce|vc) tambem)\b/g,
    ok: /^\s*(ok+|okay|blz|beleza|show|top|perfeito|certo|combinado|fechado|massa|otimo|entendi|ah sim|ta bom|ta certo|joia|sim)\b(?! ?\?)/g
};
const FORMAL = /\b(senhor|senhora|sr|sra|prezad[oa]s?|gostaria|poderia|poderiam|por gentileza|por obsequio|cordialmente|atenciosamente|agradeco|grat[oa]|desde ja|solicito|aguardo (?:o |seu |o seu )?retorno|cara senhora|caro senhor)\b/;
const INFORMAL = /\b(vc|vcs|blz|valeu|vlw|kk+|rs+|haha\w*|opa|e ai|eai|eae|tmj|pfv|pf|mano|mto|mt|tb|tbm|ta|to|pra|pro|obg|brigad[oa]|show|top|massa|salve|fala|td|q|oie|beleza)\b/;
// Sobras que não contam como pergunta ("viu", "muito", "nossa"...)
const ENCHIMENTO = /\b(viu|muito|mesmo|nossa|entao|ne|ai|e|sim|ok|ta|mais|uma|um|pra|para|voce|vc|com|de|a|o|tambem)\b/g;

function analisar(texto) {
    const original = String(texto || "");
    const n = semAcento(original);
    const achados = {};
    const cortes = [];
    for (const [nome, re] of Object.entries(PADROES)) {
        re.lastIndex = 0;
        let m;
        while ((m = re.exec(n))) {
            if (!m[0].trim()) { re.lastIndex++; continue; }
            (achados[nome] ||= []).push(m[0].trim());
            cortes.push([m.index, m.index + m[0].length]);
        }
    }
    // "tudo bem" sem ponto de interrogação e sem cumprimento é concordância ("tudo bem, pode mandar"), não pergunta
    if (achados.comoVai && !/\?/.test(n) && !achados.periodo && !achados.oi) { achados.ok ||= achados.comoVai; delete achados.comoVai; }

    let resto = "";
    let ultimo = 0;
    for (const [i, f] of cortes.sort((a, b) => a[0] - b[0])) {
        if (i > ultimo) resto += original.slice(ultimo, i) + " ";
        ultimo = Math.max(ultimo, f);
    }
    resto += original.slice(ultimo);
    resto = resto.replace(/\s+([,.!?])/g, "$1").replace(/([,.;:!?])(?:\s*[,.;:!])+/g, "$1")
        .replace(/^[\s,.;:!?)-]+/, "").replace(/^(e|mas)\s+(?=\S)/i, m => m) // "e a autonomia?" continua pergunta
        .replace(/[\s,;:(-]+$/, "").replace(/\s+/g, " ").trim();
    if (!/[A-Za-zÀ-ÿ0-9]/.test(resto)) resto = "";
    const palavras = semAcento(resto).replace(/[^a-z0-9 ]/g, " ").replace(ENCHIMENTO, " ").split(/\s+/).filter(Boolean);

    const tem = Object.keys(achados).length > 0;
    const formal = FORMAL.test(n) && !INFORMAL.test(n.replace(/\b(?:bom dia|boa tarde|boa noite)\b/g, ""));
    // Só cortesia: sobrou no máximo um nome ("obrigado, João"), sem pergunta nem número
    const soCortesia = tem && (!palavras.length || (palavras.length <= 2 && !/[?\d]/.test(resto)));
    return { ...achados, tem, formal, soCortesia, resto: soCortesia ? "" : resto };
}

// ---------- Retribuir ----------

const PERIODO = { "bom dia": "Bom dia", "boa tarde": "Boa tarde", "boa noite": "Boa noite" };
const DESEJOS = [
    [/bom (fim|final) de semana|bom fds/, "Bom fim de semana"], [/bom trabalho/, "Bom trabalho"], [/bom descanso/, "Bom descanso"],
    [/bom domingo/, "Bom domingo"], [/bom sabado/, "Bom sábado"], [/bom feriado/, "Bom feriado"], [/boa semana/, "Boa semana"],
    [/boa sexta/, "Boa sexta"], [/boa folga/, "Boa folga"], [/boa viagem/, "Boa viagem"], [/feliz natal/, "Feliz Natal"],
    [/feliz ano novo/, "Feliz Ano Novo"], [/boas festas/, "Boas festas"], [/deus/, "DEUS"]
];
function desejo(achado, formal) {
    const pra = formal ? "para" : "pra";
    const frase = DESEJOS.find(([re]) => re.test(achado))?.[1];
    if (!frase) return null;
    if (frase === "DEUS") return `Amém, ${pra} você também!`;
    return `${frase} ${pra} você também!`;
}
function despedida(achado, formal) {
    const m = achado.match(/ate (amanha|segunda|breve|logo)/);
    if (m) return { amanha: "Até amanhã!", segunda: "Até segunda!", breve: "Até breve!", logo: "Até logo!" }[m[1]];
    if (/abrac|abs/.test(achado)) return formal ? "Um abraço!" : "Abraço!";
    return formal ? "Até breve!" : "Até mais!";
}
// Coloca o nome na primeira frase: "Imagina!" -> "Imagina, Let!"
function comNome(frase, nome) {
    if (!nome || !frase) return frase;
    return frase.replace(/([!?.])/, `, ${nome}$1`);
}

// Frases de cortesia para o CLIENTE. puro = a mensagem era só cortesia (fecha a conversa);
// senão é a abertura que vai antes da resposta à pergunta.
function pecasCliente(c, { nome = "", vendedorFalou = false, puro = false } = {}) {
    const f = c.formal;
    const pecas = [];
    const encerrando = puro && vendedorFalou && (c.agradecimento || c.despedida || c.retorno || c.desejo);
    const periodo = c.periodo && PERIODO[c.periodo[0]];

    if (periodo && !encerrando) pecas.push(`${periodo}!`);
    else if (c.oi && !vendedorFalou) pecas.push(f ? "Olá!" : sortear(["Opa!", "Oi!", "Fala!"]));

    if (c.comoVai) {
        pecas.push(puro
            ? (f ? "Tudo bem, sim! E com você?" : sortear(["Tudo ótimo por aqui, e com você?", "Tudo certo por aqui! E com você?", "Tudo joia, e você?"]))
            : (f ? "Tudo bem, sim!" : sortear(["Tudo ótimo por aqui!", "Tudo certo por aqui!"])));
    }
    if (c.desculpa) pecas.push(f ? "Não se preocupe!" : sortear(["Imagina, sem problema!", "Que isso, sem problema!", "Relaxa, sem problema!"]));
    if (c.elogio) pecas.push(f ? "Fico muito feliz em saber! Eu que agradeço." : sortear(["Que bom ouvir isso! Eu que agradeço.", "Poxa, que bom ouvir isso! Eu que agradeço."]));
    else if (c.agradecimento) {
        pecas.push(c.retorno || encerrando
            ? (f ? "Eu que agradeço pelo contato!" : sortear(["Eu que agradeço pela conversa!", "Imagina, eu que agradeço!"]))
            : (f ? sortear(["Por nada!", "Eu que agradeço!", "Imagina, é um prazer ajudar!"]) : sortear(["Imagina!", "Por nada!", "Eu que agradeço!", "Tamo junto!"])));
    }
    if (puro && c.ok && !pecas.length && !c.retorno && !c.desejo && !c.despedida) pecas.push(f ? "Perfeito!" : sortear(["Fechado!", "Combinado!", "Beleza!"]));
    if (c.retorno) pecas.push(f ? "Fico no aguardo, sem pressa." : sortear(["Fico no aguardo, sem pressa!", "Tranquilo, fico no aguardo!"]));
    if (c.desejo) { const d = desejo(c.desejo[0], f); if (d) pecas.push(d); }
    if (periodo && encerrando) pecas.push(f ? `Tenha uma ${periodo.toLowerCase()}!`.replace("uma bom dia", "um bom dia") : `${periodo} pra você!`);
    if (c.despedida) pecas.push(despedida(c.despedida.join(" "), f));

    if (puro && !c.retorno && !c.desejo && !c.despedida && !(periodo && encerrando)) {
        if (c.agradecimento || c.elogio || c.ok || c.desculpa) {
            pecas.push(f ? "Qualquer dúvida, estou à disposição." : sortear(["Qualquer dúvida é só me chamar.", "Se pintar qualquer dúvida, me chama aqui.", "Tô por aqui pro que precisar."]));
        } else if (!vendedorFalou) {
            pecas.push(f ? "Em que posso ajudar? Tem algum modelo em mente?" : sortear(["Me conta, qual carro te chamou atenção?", "Em que posso te ajudar? Tá olhando algum modelo?", "Tô à disposição! Tá pensando em algum carro?"]));
        } else if (!c.comoVai) {
            pecas.push(f ? "Em que posso ajudar?" : "Em que posso te ajudar?");
        }
    }
    if (!pecas.length) return "";
    pecas[0] = comNome(pecas[0], nome);
    return pecas.join(" ");
}

// Resposta para o VENDEDOR quando ele só cumprimenta ou agradece o assistente
function responderVendedor(c) {
    if (!c.soCortesia) return null;
    const f = c.formal;
    const pecas = [];
    const periodo = c.periodo && PERIODO[c.periodo[0]];
    const tchau = c.despedida || c.desejo;
    if (periodo && !tchau && !c.agradecimento) pecas.push(`${periodo}!`);
    else if (c.oi) pecas.push("Oi!");
    if (c.comoVai) pecas.push("Tudo certo por aqui!");
    if (c.desculpa) pecas.push("Imagina, sem problema!");
    if (c.elogio) pecas.push(f ? "Fico feliz em ajudar!" : sortear(["Valeu! Fico feliz em ajudar.", "Opa, que bom que ajudou!"]));
    else if (c.agradecimento) pecas.push(f ? "Por nada! Estou à disposição." : sortear(["De nada!", "Por nada!", "Imagina!", "Tamo junto!"]));
    if (c.desejo) { const d = desejo(c.desejo[0], f); if (d) pecas.push(d); }
    if (periodo && (tchau || c.agradecimento)) pecas.push(`${periodo} pra você!`);
    if (c.despedida) pecas.push(despedida(c.despedida.join(" "), f));
    if (c.agradecimento || c.elogio || tchau) pecas.push(sortear(["Boas vendas!", "Qualquer outra dúvida, é só perguntar.", "Tô por aqui pro que precisar."]));
    else if (c.ok) pecas.push(sortear(["Fechado! Qualquer coisa, é só chamar.", "Beleza! Qualquer dúvida, é só perguntar."]));
    else pecas.push("Em que posso ajudar? Pode perguntar de autonomia, preço, garantia, comparativo...");
    return pecas.join(" ");
}

// Tom formal: tira a gíria da mensagem pronta (pra -> para, tá -> está, Bora -> Vamos...)
function formalizar(texto) {
    return String(texto || "")
        .replace(/\bt[áa] rolando\b/g, "está valendo")
        .replace(/\bBora marcar\b/g, "Vamos marcar").replace(/\bBora!/g, "Vamos lá!").replace(/\bbora\b/g, "vamos")
        .replace(/\bDemais!/g, "Ótimo!").replace(/\bFechado!/g, "Perfeito!").replace(/\bFechado,/g, "Perfeito,")
        .replace(/\bTamo junto\b/g, "Por nada").replace(/\bcurtir\b/g, "gostar d")
        .replace(/gostar d o /g, "gostar do ").replace(/gostar d a /g, "gostar da ").replace(/gostar d(?=[\s.!?,]|$)/g, "gostar")
        .replace(/\b(Opa|Fala|Oi)(,| ?!)/g, "Olá$2").replace(/\bE aí, ([^,!?]+), tudo certo\?/g, "Olá, $1, tudo bem?").replace(/\bE aí, tudo certo\?/g, "Olá, tudo bem?")
        .replace(/\bMe conta\b/g, "Me conte").replace(/\bme chama\b/g, "me chame")
        .replace(/\bpra\b/g, "para").replace(/\bPra\b/g, "Para").replace(/\bpros\b/g, "para os").replace(/\bpras\b/g, "para as").replace(/\bpro\b/g, "para o")
        .replace(/\bt[áa]\b(?=\s)/g, "está").replace(/\bTá\b/g, "Está").replace(/\btô\b/g, "estou").replace(/\bTô\b/g, "Estou");
}

module.exports = { analisar, pecasCliente, responderVendedor, formalizar, semAcento };
