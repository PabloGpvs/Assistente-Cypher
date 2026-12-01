const express = require("express");
const comparatorService = require("./comparator.service");
const contraproposta = require("./contraproposta.service");
const authMiddleware = require("../auth/auth.middleware");
const { handle, parseId } = require("../shared/http-error");

const router = express.Router();

// GET /api/compare?versions=1,4,6
router.get("/api/compare", authMiddleware, handle(async (req, res) => {
    const ids = String(req.query.versions || "").split(",").map(parseId).filter(Boolean);
    res.json(await comparatorService.compare(ids));
}));

// GET /api/compare/suggest/leap-c10 -> ids de versões (modelo + concorrentes)
router.get("/api/compare/suggest/:slug", authMiddleware, handle(async (req, res) => {
    res.json({ versions: await comparatorService.suggestion(req.params.slug) });
}));

// GET /api/compare/counter?own=1&rival=6&rivalPrice=185000&discount=5000
// Contraproposta: o que responder onde o concorrente ganha + conta do preço
router.get("/api/compare/counter", authMiddleware, handle(async (req, res) => {
    res.json(await contraproposta.montar({
        ownVersionId: req.query.own, rivalVersionId: req.query.rival,
        rivalPrice: req.query.rivalPrice, discount: req.query.discount
    }));
}));

module.exports = router;
