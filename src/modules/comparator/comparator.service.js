const repo = require("../../database/repository");
const HttpError = require("../shared/http-error");
const { GROUPS, SPEC_KEYS } = require("../shared/spec-keys");
const { versionFull, modelSummary } = require("../vehicles/vehicle.service");

// Compara de 2 a 6 versões lado a lado.
// Para cada linha com "better" definido, marca a melhor e a pior célula e
// gera pontos fortes e fracos de cada veículo.
async function compare(versionIds) {
    if (versionIds.length < 2 || versionIds.length > 6) {
        throw new HttpError(400, "Escolha de 2 a 6 versões para comparar.");
    }

    const cat = await repo.catalog();
    const versions = versionIds.map(id => {
        const v = cat.versions.find(x => x.id === id);
        if (!v) throw new HttpError(404, `Versão ${id} não encontrada.`);
        return versionFull(cat, v);
    });

    const columns = versions.map(v => {
        const model = modelSummary(cat, cat.models.find(m => m.id === v.modelId));
        return {
            versionId: v.id, versionName: v.name, model: model.name, slug: model.slug,
            brand: model.brand?.name, own: model.brand?.own, color: model.color, bodyType: model.bodyType, photo: model.photo,
            powertrain: model.powertrain, price: v.price, priceStatus: v.priceStatus
        };
    });

    // Linha extra de custo-benefício: R$ por km de autonomia elétrica
    const derived = versions.map(v => {
        const range = v.specs.find(s => s.key === "autonomia_wltp")?.numeric
            ?? v.specs.find(s => s.key === "autonomia_inmetro")?.numeric;
        return v.price && range ? Math.round(v.price / range) : null;
    });

    const pros = columns.map(() => []);
    const cons = columns.map(() => []);
    const wins = columns.map(() => 0);

    const rows = Object.entries(SPEC_KEYS)
        .map(([key, d]) => {
            const cells = versions.map(v => {
                const s = v.specs.find(x => x.key === key);
                return s ? { value: s.value, numeric: s.numeric, status: s.status, source: s.source } : null;
            });
            if (cells.every(c => !c)) return null;
            return { key, label: d.label, unit: d.unit, group: d.group, better: d.better, cells };
        })
        .filter(Boolean);

    rows.push({
        key: "reais_por_km", label: "Preço por km de autonomia", unit: "R$/km", group: "Custo-benefício", better: "menor",
        cells: derived.map(n => n == null ? null : { value: String(n), numeric: n, status: "ESTIMADO", source: null })
    });

    for (const row of rows) {
        if (!row.better) continue;
        const nums = row.cells.map(c => c?.numeric).filter(n => typeof n === "number");
        if (nums.length < 2 || Math.min(...nums) === Math.max(...nums)) continue;

        const best = row.better === "maior" ? Math.max(...nums) : Math.min(...nums);
        const worst = row.better === "maior" ? Math.min(...nums) : Math.max(...nums);

        row.cells.forEach((c, i) => {
            if (!c || typeof c.numeric !== "number") return;
            if (c.numeric === best) { c.best = true; wins[i]++; pros[i].push(row.label); }
            if (c.numeric === worst) { c.worst = true; cons[i].push(row.label); }
        });
    }

    // Preço: menor é melhor
    const prices = columns.map(c => c.price).filter(p => p != null);
    if (prices.length >= 2) {
        const min = Math.min(...prices);
        const max = Math.max(...prices);
        columns.forEach((c, i) => {
            if (c.price === min && min !== max) pros[i].unshift(`Menor preço (diferença de até R$ ${(max - min).toLocaleString("pt-BR")})`);
            if (c.price === max && min !== max) cons[i].unshift("Maior preço");
        });
    }

    const order = [...GROUPS, "Custo-benefício"];
    const groups = order
        .map(group => ({ group, rows: rows.filter(r => r.group === group) }))
        .filter(g => g.rows.length);

    return {
        columns: columns.map((c, i) => ({ ...c, wins: wins[i], pros: pros[i], cons: cons[i] })),
        groups,
        notice: "Comparação gerada a partir da base cadastrada. Itens ESTIMADOS ou NÃO CONFIRMADOS devem ser conferidos antes de apresentar ao cliente."
    };
}

// Sugestão automática: a versão mais barata do modelo + concorrentes cadastrados
async function suggestion(slug) {
    const cat = await repo.catalog();
    const model = cat.models.find(m => m.slug === slug);
    if (!model) throw new HttpError(404, "Modelo não encontrado.");

    const cheapest = id => cat.versions
        .filter(v => v.modelId === id)
        .sort((a, b) => (a.price ?? 9e9) - (b.price ?? 9e9))[0];

    const ids = [model.id, ...cat.competitors.filter(c => c.modelId === model.id).map(c => c.competitorId)];
    return ids.map(cheapest).filter(Boolean).slice(0, 4).map(v => v.id);
}

module.exports = { compare, suggestion };
