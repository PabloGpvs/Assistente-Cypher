const express = require("express");
const authService = require("./auth.service");
const authMiddleware = require("./auth.middleware");
const rateLimit = require("../shared/rate-limit");
const { handle } = require("../shared/http-error");

const router = express.Router();

// Até 10 tentativas por e-mail + IP a cada 15 minutos
const limiteLogin = rateLimit({
    max: 10,
    windowMs: 15 * 60 * 1000,
    key: req => `login:${req.ip}:${String(req.body?.email || "").trim().toLowerCase()}`,
    message: "Muitas tentativas de login. Aguarde 15 minutos e tente de novo."
});

router.post("/api/auth/login", limiteLogin, handle(async (req, res) => {
    res.json(await authService.login(req.body?.email, req.body?.password));
}));

const limiteCadastro = rateLimit({ max: 5, windowMs: 60 * 60 * 1000, key: req => `cadastro:${req.ip}`, message: "Muitos cadastros seguidos. Tente de novo mais tarde." });

router.post("/api/auth/register", limiteCadastro, handle(async (req, res) => {
    res.status(201).json(await authService.registrar(req.body));
}));

router.get("/api/auth/me", authMiddleware, handle(async (req, res) => {
    res.json(await authService.me(req.user.id));
}));

router.put("/api/auth/me", authMiddleware, handle(async (req, res) => {
    res.json(await authService.atualizarMe(req.user.id, req.body));
}));

router.post("/api/auth/password", authMiddleware, handle(async (req, res) => {
    res.json(await authService.trocarSenha(req.user.id, req.body?.currentPassword, req.body?.newPassword));
}));

module.exports = router;
