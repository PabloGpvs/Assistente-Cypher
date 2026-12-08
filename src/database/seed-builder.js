// Converte prisma/seed-data.js (com slugs) em tabelas com ids numéricos.
// Usado pelo modo demonstração (memória) e pelo prisma/seed.js (banco).

const data = require("../../prisma/seed-data");
const { chaveValida } = require("../modules/shared/spec-keys");

function buildFromSeed() {
    const now = new Date().toISOString();
    const out = {
        sources: [], brands: [], models: [], competitors: [], versions: [],
        specs: [], arguments: [], market: [], documents: []
    };

    const sourceId = {};
    data.sources.forEach((s, i) => {
        sourceId[s.key] = i + 1;
        out.sources.push({ id: i + 1, name: s.name, url: s.url, kind: s.kind, checkedAt: s.checkedAt ? new Date(s.checkedAt).toISOString() : now });
    });
    const BASE = sourceId.base;
    // Chave de fonte -> id (avisa se o seed citar uma fonte que não existe)
    const fonte = (key, padrao = BASE) => {
        if (!key) return padrao;
        if (!sourceId[key]) throw new Error(`Fonte desconhecida no seed: ${key}`);
        return sourceId[key];
    };

    const brandId = {};
    data.brands.forEach((b, i) => {
        brandId[b.slug] = i + 1;
        out.brands.push({ id: i + 1, name: b.name, slug: b.slug, country: b.country, own: Boolean(b.store), store: b.store || null });
    });

    const { lojaValida } = require("../modules/shared/lojas");
    data.brands.forEach(b => { if (b.store && !lojaValida(b.store)) throw new Error(`Loja desconhecida no seed: ${b.store}`); });

    const modelId = {};
    data.models.forEach((m, i) => {
        modelId[m.slug] = i + 1;
        out.models.push({
            id: i + 1, brandId: brandId[m.brand], name: m.name, slug: m.slug, bodyType: m.bodyType,
            segment: m.segment || null, powertrain: m.powertrain, tagline: m.tagline || null,
            description: m.description || null, color: m.color || null, soldInBrazil: m.soldInBrazil !== false, updatedAt: now
        });
    });

    let versionSeq = 0;
    let specSeq = 0;
    data.models.forEach(m => {
        (m.competitors || []).forEach(c => {
            if (!modelId[c]) throw new Error(`Concorrente desconhecido no seed: ${c} (em ${m.slug})`);
            out.competitors.push({ modelId: modelId[m.slug], competitorId: modelId[c], note: null });
        });

        m.versions.forEach(v => {
            const id = ++versionSeq;
            out.versions.push({
                id, modelId: modelId[m.slug], name: v.name, modelYear: v.modelYear || null,
                price: v.price ?? null, priceStatus: v.priceStatus || "ESTIMADO",
                sourceId: fonte(v.priceSource || v.source), updatedAt: now
            });

            // valor | [valor, status] | [valor, status, fonte]
            Object.entries(v.specs).forEach(([key, raw]) => {
                if (!chaveValida(key)) throw new Error(`Chave de ficha técnica desconhecida no seed: ${key}`);
                const [value, status, src] = Array.isArray(raw) ? raw : [raw];
                out.specs.push({
                    id: ++specSeq, versionId: id, key, value: String(value),
                    numeric: typeof value === "number" ? value : null,
                    status: status || v.specStatus || "ESTIMADO", sourceId: fonte(src || v.source), updatedAt: now
                });
            });
        });
    });

    data.salesArguments.forEach((a, i) => out.arguments.push({
        id: i + 1, modelId: a.model ? modelId[a.model] : null, store: a.store || null, type: a.type, title: a.title, body: a.body,
        tags: a.tags || [], status: a.status || "ESTIMADO", sourceId: fonte(a.source, sourceId.treinamento), updatedAt: now
    }));

    data.market.forEach((e, i) => out.market.push({
        id: i + 1, brandId: e.brand ? brandId[e.brand] : null, modelId: e.model ? modelId[e.model] : null,
        kind: e.kind, title: e.title, detail: e.detail || null, date: new Date(e.date).toISOString(),
        status: e.status || "NAO_CONFIRMADO", sourceId: fonte(e.source)
    }));

    data.documents.forEach((d, i) => out.documents.push({
        id: i + 1, modelId: d.model ? modelId[d.model] : null, title: d.title, kind: d.kind,
        url: d.url, content: d.content || null, sourceId: fonte(d.source), updatedAt: now
    }));

    return out;
}

module.exports = { buildFromSeed };
