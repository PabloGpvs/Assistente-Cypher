const express = require("express");
const recomendacao = require("./recomendacao.service");
const authMiddleware = require("../auth/auth.middleware");
const { handle } = require("../shared/http-error");

const router = express.Router();

// Perguntas da tela "Qual combina?"
router.get("/api/recomendacao/perguntas", authMiddleware, handle(async (req, res) => {
    res.json({ perguntas: recomendacao.PERGUNTAS, tipos: recomendacao.TIPOS });
}));

// Respostas -> motorização e versão indicadas (POST /api/recomendacao { km, carga, estrada, espaco })
router.post("/api/recomendacao", authMiddleware, handle(async (req, res) => {
    res.json(await recomendacao.recomendar(req.body));
}));

module.exports = router;
