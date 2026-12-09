const express = require("express");
const perguntas = require("./perguntas.service");
const authMiddleware = require("../auth/auth.middleware");
const { requireRole, canEditCatalog } = require("../shared/permissions");
const { handle } = require("../shared/http-error");

const router = express.Router();
const gestores = [authMiddleware, requireRole(canEditCatalog)]; // ADMIN, DIRETOR e GERENTE

// GET /api/perguntas-sem-resposta?status=ABERTA|IGNORADA|RESOLVIDA
router.get("/api/perguntas-sem-resposta", gestores, handle(async (req, res) => res.json(await perguntas.listar(req.query))));
router.patch("/api/perguntas-sem-resposta/:id", gestores, handle(async (req, res) => res.json(await perguntas.alterarStatus(req.params.id, req.body?.status))));

module.exports = router;
