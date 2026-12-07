const express = require("express");
const condicoes = require("./condicoes.service");
const authMiddleware = require("../auth/auth.middleware");
const { requireRole, canEditCatalog } = require("../shared/permissions");
const { handle } = require("../shared/http-error");

const router = express.Router();
const gestores = [authMiddleware, requireRole(canEditCatalog)]; // ADMIN, DIRETOR e GERENTE

// Consulta: toda a equipe da loja
router.get("/api/condicoes", authMiddleware, handle(async (req, res) => res.json(await condicoes.listar(req.user))));

// Cadastro: gestores
router.post("/api/condicoes", gestores, handle(async (req, res) => res.status(201).json(await condicoes.criar(req.body, req.user))));
router.put("/api/condicoes/:id", gestores, handle(async (req, res) => res.json(await condicoes.alterar(req.params.id, req.body, req.user))));
router.delete("/api/condicoes/:id", gestores, handle(async (req, res) => { await condicoes.excluir(req.params.id, req.user); res.status(204).end(); }));

module.exports = router;
