const express = require("express");
const crm = require("./crm.service");
const dashboard = require("./dashboard.service");
const authMiddleware = require("../auth/auth.middleware");
const { requireRole, canEditCatalog } = require("../shared/permissions");
const { handle } = require("../shared/http-error");

const router = express.Router();
const gestores = [authMiddleware, requireRole(canEditCatalog)]; // ADMIN, DIRETOR e GERENTE

router.use(["/api/crm", "/api/customers", "/api/opportunities", "/api/tasks", "/api/agenda"], authMiddleware);

// Listas fixas (etapas, origens, motivos) e vendedores
router.get("/api/crm/meta", handle(async (req, res) => res.json(await crm.meta(req.user))));

// Funil: GET /api/crm/funil?owner=todos|eu|<id>&q=&dias=30
router.get("/api/crm/funil", handle(async (req, res) => res.json(await crm.funil(req.user, req.query))));

// Clientes
router.post("/api/customers", handle(async (req, res) => res.status(201).json(await crm.criarCliente(req.body, req.user))));
router.get("/api/customers/:id", handle(async (req, res) => res.json(await crm.detalhe(req.params.id, req.user))));
router.put("/api/customers/:id", handle(async (req, res) => res.json(await crm.editarCliente(req.params.id, req.body, req.user))));
router.delete("/api/customers/:id", handle(async (req, res) => { await crm.excluirCliente(req.params.id, req.user); res.status(204).end(); }));
router.post("/api/customers/:id/opportunities", handle(async (req, res) => res.status(201).json(await crm.novaOportunidade(req.params.id, req.body, req.user))));
router.post("/api/customers/:id/events", handle(async (req, res) => res.status(201).json(await crm.novoEvento(req.params.id, req.body, req.user))));
// Perfil de uso da tela "Qual combina?"
router.put("/api/customers/:id/perfil", handle(async (req, res) => res.json(await crm.salvarPerfil(req.params.id, req.body, req.user))));

// Negociações (mudar etapa, valor, modelo, motivo da perda)
router.patch("/api/opportunities/:id", handle(async (req, res) => res.json(await crm.alterarOportunidade(req.params.id, req.body, req.user))));
router.delete("/api/opportunities/:id", handle(async (req, res) => { await crm.excluirOportunidade(req.params.id, req.user); res.status(204).end(); }));

// Agenda
router.get("/api/agenda", handle(async (req, res) => res.json(await crm.agenda(req.user, req.query))));
router.post("/api/tasks", handle(async (req, res) => res.status(201).json(await crm.criarTarefa(req.body, req.user))));
router.patch("/api/tasks/:id", handle(async (req, res) => res.json(await crm.alterarTarefa(req.params.id, req.body, req.user))));
router.delete("/api/tasks/:id", handle(async (req, res) => { await crm.excluirTarefa(req.params.id, req.user); res.status(204).end(); }));

// Painel do gerente: GET /api/dashboard?dias=30&owner=
router.get("/api/dashboard", gestores, handle(async (req, res) => res.json(await dashboard.painel(req.user, req.query))));

module.exports = router;
