const express = require("express");
const service = require("./proposals.service");
const authMiddleware = require("../auth/auth.middleware");
const { handle } = require("../shared/http-error");
const rateLimit = require("../shared/rate-limit");

const router = express.Router();

const limite = rateLimit({ max: 30, windowMs: 60000, key: req => `proposta:${req.user?.id}`, message: "Muitas propostas seguidas. Aguarde um minuto." });

// Vendedor gera: POST /api/proposals { versionId, clientName, clientPhone?, price?, financing?, competitorVersionId?, competitorPrice?, validityDays?, sellerPhone?, note? }
router.post("/api/proposals", authMiddleware, limite, handle(async (req, res) => {
    res.status(201).json(await service.criar(req.body, req.user));
}));

// Cliente abre o link (sem login): GET /api/public/proposals/:token
router.get("/api/public/proposals/:token", handle(async (req, res) => {
    res.set("Cache-Control", "no-store");
    res.json(service.abrir(req.params.token));
}));

module.exports = router;
