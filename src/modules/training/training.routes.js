const express = require("express");
const service = require("./training.service");
const authMiddleware = require("../auth/auth.middleware");
const { handle } = require("../shared/http-error");
const rateLimit = require("../shared/rate-limit");
const { requireRole, canEditCatalog } = require("../shared/permissions");

const router = express.Router();
router.use("/api/treino", authMiddleware);
const limite = rateLimit({ max: 30, windowMs: 60000, key: req => `treino:${req.user?.id}`, message: "Muitas provas seguidas. Aguarde um minuto." });

// Situação do vendedor: mini-testes aprovados, prova final e selo
router.get("/api/treino/progresso", handle(async (req, res) => res.json(await service.progresso(req.user))));

// Começar: { tema } para o mini-teste da etapa ou { final: true } para a prova final
router.post("/api/treino/iniciar", limite, handle(async (req, res) => res.status(201).json(await service.iniciar(req.user, req.body))));

// Responder uma pergunta: { sessao, n, opcao }
router.post("/api/treino/responder", handle(async (req, res) => res.json(await service.responder(req.user, req.body))));

// Terminar e corrigir: { sessao }
router.post("/api/treino/finalizar", handle(async (req, res) => res.json(await service.finalizar(req.user, req.body))));

// Visão do gerente: só ADMIN e GERENTE
const gestores = requireRole(canEditCatalog);
router.get("/api/treino/equipe", gestores, handle(async (req, res) => res.json(await service.equipe())));
router.get("/api/treino/equipe/:id", gestores, handle(async (req, res) => res.json(await service.vendedor(req.params.id))));

module.exports = router;
