// Biblioteca comercial (argumentos, diferenciais, objeções, FAQ) e
// inteligência de mercado. Só leitura: o cadastro fica no módulo admin.

const express = require("express");
const repo = require("../../database/repository");
const { sourceOf } = require("../vehicles/vehicle.service");
const { normalize } = require("../knowledge/knowledge.service");
const authMiddleware = require("../auth/auth.middleware");
const { handle } = require("../shared/http-error");

const router = express.Router();

// GET /api/arguments?type=OBJECAO&model=leap-c10&q=bateria
router.get("/api/arguments", authMiddleware, handle(async (req, res) => {
    const cat = await repo.catalog();
    const { type, model, q } = req.query;
    const modelRow = model ? cat.models.find(m => m.slug === model) : null;
    const term = normalize(q || "");

    const list = cat.arguments
        .filter(a => !type || a.type === type)
        .filter(a => !modelRow || a.modelId === modelRow.id || a.modelId === null)
        .filter(a => !term || normalize(`${a.title} ${a.body} ${(a.tags || []).join(" ")}`).includes(term))
        .map(a => {
            const m = cat.models.find(x => x.id === a.modelId);
            return { ...a, model: m ? { slug: m.slug, name: m.name } : null, source: sourceOf(cat, a.sourceId) };
        });

    res.json(list);
}));

// GET /api/market
router.get("/api/market", authMiddleware, handle(async (req, res) => {
    const cat = await repo.catalog();
    const list = cat.market
        .map(e => {
            const m = cat.models.find(x => x.id === e.modelId);
            const b = cat.brands.find(x => x.id === e.brandId);
            return {
                ...e, model: m ? { slug: m.slug, name: m.name } : null,
                brand: b ? { name: b.name, own: b.own } : null, source: sourceOf(cat, e.sourceId)
            };
        })
        .sort((a, b) => b.date.localeCompare(a.date));

    res.json(list);
}));

// Painel de preços: todas as versões de todas as marcas, para o mercado
router.get("/api/market/prices", authMiddleware, handle(async (req, res) => {
    const cat = await repo.catalog();
    res.json(cat.versions.map(v => {
        const m = cat.models.find(x => x.id === v.modelId);
        const b = cat.brands.find(x => x.id === m?.brandId);
        return {
            versionId: v.id, version: v.name, model: m?.name, slug: m?.slug, segment: m?.segment,
            brand: b?.name, own: b?.own, soldInBrazil: m?.soldInBrazil !== false, price: v.price, priceStatus: v.priceStatus, updatedAt: v.updatedAt
        };
    }).sort((a, b) => (a.segment || "").localeCompare(b.segment || "") || (a.price ?? 0) - (b.price ?? 0)));
}));

module.exports = router;
