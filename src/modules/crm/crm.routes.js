const express = require("express");
const crm = require("./crm.service");
const authMiddleware = require("../auth/auth.middleware");
const { handle } = require("../shared/http-error");

const router = express.Router();

router.use(["/api/crm", "/api/customers"], authMiddleware);

// Vendedores que o usuário enxerga (gestor escolhe de quem ver os clientes)
router.get("/api/crm/meta", handle(async (req, res) => res.json(await crm.meta(req.user))));

// Clientes: cadastro leve (nome e WhatsApp), com as simulações e o perfil do "Qual combina?"
router.get("/api/customers", handle(async (req, res) => res.json(await crm.lista(req.user, req.query))));
router.post("/api/customers", handle(async (req, res) => res.status(201).json(await crm.criarCliente(req.body, req.user))));
router.get("/api/customers/:id", handle(async (req, res) => res.json(await crm.detalhe(req.params.id, req.user))));
router.put("/api/customers/:id", handle(async (req, res) => res.json(await crm.editarCliente(req.params.id, req.body, req.user))));
router.delete("/api/customers/:id", handle(async (req, res) => { await crm.excluirCliente(req.params.id, req.user); res.status(204).end(); }));
// Perfil de uso da tela "Qual combina?"
router.put("/api/customers/:id/perfil", handle(async (req, res) => res.json(await crm.salvarPerfil(req.params.id, req.body, req.user))));

module.exports = router;
