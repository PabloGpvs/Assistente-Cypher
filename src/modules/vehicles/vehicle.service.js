const repo = require("../../database/repository");
const HttpError = require("../shared/http-error");
const { GROUPS, describe } = require("../shared/spec-keys");
const fotos = require("../photos/photos.service");

// Montagem dos objetos que o front recebe

function sourceOf(cat, sourceId) {
    const s = cat.sources.find(x => x.id === sourceId);
    return s ? { id: s.id, name: s.name, kind: s.kind, url: s.url, checkedAt: s.checkedAt } : null;
}

function specItem(cat, spec) {
    const d = describe(spec.key);
    return {
        id: spec.id, key: spec.key, label: d.label, unit: d.unit, group: d.group, better: d.better,
        value: spec.value, numeric: spec.numeric, status: spec.status,
        updatedAt: spec.updatedAt, source: sourceOf(cat, spec.sourceId)
    };
}

function groupSpecs(items) {
    const order = [...GROUPS, "Outros"];
    return order
        .map(group => ({ group, items: items.filter(i => i.group === group) }))
        .filter(g => g.items.length);
}

// Motorização de cada versão: quem tem motor a combustão é REEV (Ultra-Híbrido)
// quando o modelo é elétrico; PHEV/HEV continuam como estão.
function versionPowertrain(cat, model, version) {
    const temCombustao = cat.specs.some(s => s.versionId === version.id && s.key === "motor_combustao");
    if (temCombustao) return ["PHEV", "HEV", "MHEV", "ICE"].includes(model?.powertrain) ? model.powertrain : "REEV";
    return ["BEV", "REEV"].includes(model?.powertrain) ? "BEV" : model?.powertrain;
}

function versionFull(cat, version) {
    const items = cat.specs.filter(s => s.versionId === version.id).map(s => specItem(cat, s));
    const model = cat.models.find(m => m.id === version.modelId);
    return {
        ...version,
        powertrain: versionPowertrain(cat, model, version),
        source: sourceOf(cat, version.sourceId),
        specs: items,
        specsByGroup: groupSpecs(items)
    };
}

function specValue(cat, versionId, key) {
    const s = cat.specs.find(x => x.versionId === versionId && x.key === key);
    return s ? (s.numeric ?? s.value) : null;
}

function modelSummary(cat, model) {
    const brand = cat.brands.find(b => b.id === model.brandId);
    const versions = cat.versions.filter(v => v.modelId === model.id);
    const priced = versions.filter(v => v.price != null).sort((a, b) => a.price - b.price);
    const first = priced[0] || versions[0];
    const powertrains = [...new Set(versions.map(v => versionPowertrain(cat, model, v)))];
    // Números do cartão: da versão 100% elétrica, quando houver (é a que mostra a autonomia real só na bateria)
    const destaque = versions.find(v => versionPowertrain(cat, model, v) === "BEV") || first;

    return {
        photo: fotos.capas()[model.slug] || null,
        id: model.id, slug: model.slug, name: model.name, fullName: `${brand?.name || ""} ${model.name}`.trim(),
        brand: brand ? { id: brand.id, name: brand.name, slug: brand.slug, own: brand.own } : null,
        bodyType: model.bodyType, segment: model.segment, powertrain: model.powertrain, powertrains,
        tagline: model.tagline, color: model.color, updatedAt: model.updatedAt,
        soldInBrazil: model.soldInBrazil !== false,
        versionsCount: versions.length,
        priceFrom: first?.price ?? null,
        priceStatus: first?.priceStatus ?? null,
        highlights: destaque ? {
            autonomia: specValue(cat, destaque.id, "autonomia_inmetro") ?? specValue(cat, destaque.id, "autonomia_wltp"),
            autonomiaCiclo: specValue(cat, destaque.id, "autonomia_inmetro") != null ? "Inmetro" : "WLTP",
            potencia: specValue(cat, destaque.id, "potencia_cv"),
            consumo: specValue(cat, destaque.id, "consumo_cidade_kml"),
            bateria: specValue(cat, destaque.id, "bateria_kwh")
        } : {}
    };
}

// Consultas

async function listModels({ own, bodyType, powertrain, q } = {}) {
    const cat = await repo.catalog();
    const term = (q || "").toLowerCase();

    return cat.models
        .map(m => modelSummary(cat, m))
        .filter(m => own === undefined || m.brand?.own === own)
        .filter(m => !bodyType || m.bodyType === bodyType)
        .filter(m => !powertrain || m.powertrains.includes(powertrain))
        .filter(m => !term || `${m.fullName} ${m.segment} ${m.tagline}`.toLowerCase().includes(term))
        .sort((a, b) => (b.brand?.own - a.brand?.own) || ((a.priceFrom ?? 9e9) - (b.priceFrom ?? 9e9)));
}

async function getModel(slug) {
    const cat = await repo.catalog();
    const model = cat.models.find(m => m.slug === slug);
    if (!model) throw new HttpError(404, "Modelo não encontrado.");

    const competitorIds = cat.competitors.filter(c => c.modelId === model.id).map(c => c.competitorId);
    // Se o modelo é concorrente, mostra também contra quem ele compete
    const rivalsOf = cat.competitors.filter(c => c.competitorId === model.id).map(c => c.modelId);

    return {
        ...modelSummary(cat, model),
        description: model.description,
        versions: cat.versions.filter(v => v.modelId === model.id).map(v => versionFull(cat, v)),
        competitors: competitorIds.map(id => modelSummary(cat, cat.models.find(m => m.id === id))).filter(Boolean),
        competesWith: rivalsOf.map(id => modelSummary(cat, cat.models.find(m => m.id === id))).filter(Boolean),
        arguments: cat.arguments.filter(a => a.modelId === model.id || a.modelId === null)
            .map(a => ({ ...a, source: sourceOf(cat, a.sourceId), general: a.modelId === null })),
        documents: cat.documents.filter(d => d.modelId === model.id).map(d => ({ ...d, source: sourceOf(cat, d.sourceId) })),
        market: cat.market.filter(e => e.modelId === model.id).sort((a, b) => b.date.localeCompare(a.date))
    };
}

async function listBrands() {
    const cat = await repo.catalog();
    return cat.brands.map(b => ({ ...b, models: cat.models.filter(m => m.brandId === b.id).length }));
}

module.exports = { listModels, getModel, listBrands, versionFull, modelSummary, sourceOf, versionPowertrain };
