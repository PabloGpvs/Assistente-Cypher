const express = require("express");
const knowledgeService = require("./knowledge.service");
const vehicleService = require("../vehicles/vehicle.service");
const authMiddleware = require("../auth/auth.middleware");
const { handle } = require("../shared/http-error");

const router = express.Router();

// Busca universal: GET /api/search?q=autonomia do c10
router.get("/api/search", authMiddleware, handle(async (req, res) => {
    const q = String(req.query.q || "").trim();
    if (!q) return res.json({ q, models: [], results: [] });

    const [{ results, mentioned }, models] = await Promise.all([
        knowledgeService.search(q, { limit: 12 }),
        vehicleService.listModels()
    ]);

    res.json({ q, models: models.filter(m => mentioned.includes(m.slug)), results });
}));

module.exports = router;
