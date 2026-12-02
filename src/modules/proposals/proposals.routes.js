const express = require("express");
const service = require("./proposals.service");
const authMiddleware = require("../auth/auth.middleware");
const { handle } = require("../shared/http-error");
const rateLimit = require("../shared/rate-limit");
const jwt = require("jsonwebtoken");
const { JWT_SECRET } = require("../auth/auth.service");

const router = express.Router();

const limite = rateLimit({ max: 30, windowMs: 60000, key: req => `proposta:${req.user?.id}`, message: "Muitas simulações seguidas. Aguarde um minuto." });

// Vendedor gera: POST /api/proposals { versionId, clientName, clientPhone?, price?, financing?, competitorVersionId?, competitorPrice?, validityDays?, sellerPhone?, note? }
router.post("/api/proposals", authMiddleware, limite, handle(async (req, res) => {
    res.status(201).json(await service.criar(req.body, req.user));
}));

// Cliente abre o link (sem login): GET /api/public/proposals/:token
// Quem está logado no sistema (vendedor conferindo o link) não conta como visualização do cliente
function daEquipe(req) {
    const [tipo, token] = (req.headers.authorization || "").split(" ");
    if (tipo !== "Bearer" || !token) return false;
    try { jwt.verify(token, JWT_SECRET); return true; } catch { return false; }
}

router.get("/api/public/proposals/:token", handle(async (req, res) => {
    res.set("Cache-Control", "no-store");
    res.json(await service.abrir(req.params.token, { equipe: daEquipe(req) }));
}));

// Cliente clica em "Tenho interesse" (sem login)
const limiteInteresse = rateLimit({ max: 5, windowMs: 60000, key: req => `interesse:${req.ip}`, message: "Aguarde um minuto e tente de novo." });
router.post("/api/public/proposals/:token/interesse", limiteInteresse, handle(async (req, res) => {
    res.json(await service.interesse(req.params.token, req.body));
}));

// Vendedor marca a proposta como aceita, recusada ou cancelada
router.patch("/api/proposals/:id", authMiddleware, handle(async (req, res) => {
    res.json(await service.alterarStatus(req.params.id, req.body, req.user));
}));

module.exports = router;
