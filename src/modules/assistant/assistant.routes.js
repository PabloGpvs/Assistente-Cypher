const express = require("express");
const assistantService = require("./assistant.service");
const authMiddleware = require("../auth/auth.middleware");
const { handle } = require("../shared/http-error");
const rateLimit = require("../shared/rate-limit");

const router = express.Router();

// POST /api/assistant { question, history: [{role, content}], modelSlug? }
router.post("/api/assistant", authMiddleware, rateLimit({ max: 20, windowMs: 60000 }), handle(async (req, res) => {
    const { question, history, modelSlug } = req.body || {};
    res.json(await assistantService.ask({ question, history: Array.isArray(history) ? history : [], modelSlug }));
}));

// GET /api/assistant/status -> { ativa, modelo }
router.get("/api/assistant/status", authMiddleware, (req, res) => {
    res.json(assistantService.status());
});

module.exports = router;
