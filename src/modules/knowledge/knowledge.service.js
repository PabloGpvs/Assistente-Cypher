// Base de conhecimento: transforma o catálogo em trechos (chunks) com fonte,
// status e data, e busca os mais relevantes para uma pergunta.
//
// Hoje a busca é por palavras-chave com pesos (rápida e sem dependências).
// Próximo passo previsto: embeddings (ex.: índice vetorial ao lado do banco), mantendo o
// mesmo formato de chunk.

const repo = require("../../database/repository");
const { versionFull, modelSummary, sourceOf } = require("../vehicles/vehicle.service");

const STOPWORDS = new Set(("a o e é de do da dos das em no na nos nas um uma uns umas para por com sem que qual quais " +
    "quanto quanta como se ele ela isso esse essa este esta ao aos à às mais menos muito tem ter ou mas me meu minha seu sua " +
    "cliente carro veiculo veículo sobre pode posso").split(" "));

// Sinônimos simples para perguntas naturais
const SYNONYMS = {
    autonomia: ["autonomia", "alcance", "km", "roda"],
    bateria: ["bateria", "kwh"],
    potencia: ["potencia", "cv", "cavalos", "forte"],
    recarga: ["recarga", "carregar", "carregamento", "eletroposto", "tomada", "wallbox"],
    preco: ["preco", "valor", "custa", "caro", "barato"],
    seguranca: ["seguranca", "airbag", "airbags", "adas", "ncap", "frenagem"],
    garantia: ["garantia"],
    espaco: ["espaco", "porta", "malas", "entre", "eixos", "familia"],
    tecnologia: ["tecnologia", "tela", "ota", "multimidia", "app"]
};

function normalize(text) {
    return String(text || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

function tokens(text) {
    return normalize(text).split(/[^a-z0-9.]+/).filter(t => t.length > 1 && !STOPWORDS.has(t));
}

function expand(terms) {
    const out = new Set(terms);
    for (const t of terms) {
        for (const group of Object.values(SYNONYMS)) {
            if (group.includes(t)) group.forEach(g => out.add(g));
        }
    }
    return [...out];
}

function fmtSpec(item) {
    const flag = item.status === "OFICIAL" ? "" : ` [${item.status === "ESTIMADO" ? "estimado" : "não confirmado"}]`;
    return `${item.label}: ${item.value}${item.unit ? " " + item.unit : ""}${flag}`;
}

async function buildChunks() {
    const cat = await repo.catalog();
    const chunks = [];

    for (const model of cat.models) {
        const summary = modelSummary(cat, model);
        const name = summary.fullName;

        chunks.push({
            id: `model-${model.id}`, kind: "Modelo", title: name, modelSlug: model.slug, own: summary.brand?.own,
            text: `${name}: ${model.segment || ""}, ${model.powertrain}. ${model.tagline || ""}. ${model.description || ""}`,
            status: "OFICIAL", source: null, updatedAt: model.updatedAt
        });

        for (const v of cat.versions.filter(x => x.modelId === model.id)) {
            const full = versionFull(cat, v);
            const label = `${summary.brand?.name} ${v.name}`;

            chunks.push({
                id: `price-${v.id}`, kind: "Preço", title: `${label} - preço`, modelSlug: model.slug, own: summary.brand?.own,
                text: `Preço de ${label}: ${v.price != null ? "R$ " + Number(v.price).toLocaleString("pt-BR") : "não cadastrado"} [${v.priceStatus}]. Ano-modelo ${v.modelYear || "-"}.`,
                status: v.priceStatus, source: full.source, updatedAt: v.updatedAt
            });

            for (const g of full.specsByGroup) {
                const worst = g.items.some(i => i.status === "NAO_CONFIRMADO") ? "NAO_CONFIRMADO"
                    : g.items.some(i => i.status === "ESTIMADO") ? "ESTIMADO" : "OFICIAL";
                chunks.push({
                    id: `spec-${v.id}-${g.group}`, kind: "Ficha técnica", title: `${label} - ${g.group}`,
                    modelSlug: model.slug, own: summary.brand?.own,
                    text: `${label} | ${g.group}: ${g.items.map(fmtSpec).join("; ")}.`,
                    status: worst, source: g.items[0]?.source, updatedAt: g.items[0]?.updatedAt
                });
            }
        }
    }

    for (const a of cat.arguments) {
        const model = cat.models.find(m => m.id === a.modelId);
        const kind = { DIFERENCIAL: "Diferencial", OBJECAO: "Objeção", FAQ: "Dúvida frequente", ARGUMENTO: "Argumento" }[a.type];
        chunks.push({
            id: `arg-${a.id}`, kind, title: a.title, modelSlug: model?.slug || null, own: true,
            text: `${kind}${model ? " (" + model.name + ")" : ""}: ${a.title}. ${a.body} Palavras-chave: ${(a.tags || []).join(", ")}.`,
            status: a.status, source: sourceOf(cat, a.sourceId), updatedAt: a.updatedAt
        });
    }

    for (const d of cat.documents) {
        const model = cat.models.find(m => m.id === d.modelId);
        chunks.push({
            id: `doc-${d.id}`, kind: "Documento", title: d.title, modelSlug: model?.slug || null, own: true,
            text: `${d.title}. ${d.content || ""}`, status: "OFICIAL", source: sourceOf(cat, d.sourceId), updatedAt: d.updatedAt,
            url: d.url
        });
    }

    for (const e of cat.market) {
        const model = cat.models.find(m => m.id === e.modelId);
        chunks.push({
            id: `mkt-${e.id}`, kind: "Mercado", title: e.title, modelSlug: model?.slug || null, own: false,
            text: `Mercado (${e.kind}, ${e.date.slice(0, 10)}): ${e.title}. ${e.detail || ""}`,
            status: e.status, source: sourceOf(cat, e.sourceId), updatedAt: e.date
        });
    }

    return { chunks, cat };
}

// Modelos citados na pergunta ("c10", "dolphin mini"...)
function mentionedModels(cat, question) {
    const q = normalize(question);
    return cat.models.filter(m => {
        const name = normalize(m.name);
        const short = name.split(" ")[0];
        return q.includes(name) || (short.length >= 3 && new RegExp(`\\b${short}\\b`).test(q));
    });
}

async function search(question, { limit = 8, modelSlug } = {}) {
    const { chunks, cat } = await buildChunks();
    const terms = expand(tokens(question));
    const mentioned = mentionedModels(cat, question).map(m => m.slug);
    if (modelSlug && !mentioned.includes(modelSlug)) mentioned.push(modelSlug);

    const scored = chunks.map(chunk => {
        const title = normalize(chunk.title);
        const text = normalize(chunk.text);
        let score = 0;

        for (const t of terms) {
            if (title.includes(t)) score += 3;
            const hits = text.split(t).length - 1;
            score += Math.min(hits, 3);
        }
        if (mentioned.length) {
            if (mentioned.includes(chunk.modelSlug)) score *= 2.2;
            else if (chunk.modelSlug) score *= 0.5;
        }
        // Preferência leve por informação oficial
        if (chunk.status === "OFICIAL") score *= 1.1;
        return { ...chunk, score: Math.round(score * 10) / 10 };
    });

    // Descarta trechos com menos de 25% da relevância do melhor resultado
    const top = Math.max(0, ...scored.map(c => c.score));
    return {
        mentioned,
        results: scored.filter(c => c.score > 0 && c.score >= top * 0.25)
            .sort((a, b) => b.score - a.score).slice(0, limit)
    };
}

module.exports = { search, buildChunks, normalize };
