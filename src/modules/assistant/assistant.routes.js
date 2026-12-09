const express = require("express");
const assistantService = require("./assistant.service");
const perguntas = require("../perguntas/perguntas.service");
const authMiddleware = require("../auth/auth.middleware");
const { handle } = require("../shared/http-error");
const rateLimit = require("../shared/rate-limit");
const { requireRole, canManageUsers } = require("../shared/permissions");

const router = express.Router();

// POST /api/assistant { question, history: [{role, content}], modelSlug?, para?: "cliente", nome? }
// para="cliente" (Copiloto): devolve a mensagem pronta para o cliente, no tom do vendedor
router.post("/api/assistant", authMiddleware, rateLimit({ max: 20, windowMs: 60000 }), handle(async (req, res) => {
    const { question, history, modelSlug, para, nome } = req.body || {};
    const r = await assistantService.ask({
        question, history: Array.isArray(history) ? history : [], modelSlug,
        para: para === "cliente" ? "cliente" : undefined, nome: typeof nome === "string" ? nome.slice(0, 80) : ""
    });
    // Sem resposta pronta: vai para a lista "Perguntas sem resposta" do gerente
    if (["base", "sem-resposta"].includes(r?.mode) || r?.naoAchou) {
        perguntas.registrar({ question, user: req.user, origin: para === "cliente" ? "copiloto" : "assistente" });
    }
    const { naoAchou, ...resposta } = r || {};
    res.json(resposta);
}));

// Explicador rápido (Guia de vendas): termos com a explicação e a frase para o cliente
router.get("/api/glossario", authMiddleware, (req, res) => {
    res.json(require("../glossario/glossario").TERMOS.map(({ aliases, ...t }) => t));
});

// GET /api/assistant/status -> { ativa, modelo }
router.get("/api/assistant/status", authMiddleware, (req, res) => {
    res.json(assistantService.status());
});

// Ativar/desligar a IA pela tela (só ADMIN). A chave nunca volta na resposta.
const admins = [authMiddleware, requireRole(canManageUsers)];
const limiteChave = rateLimit({ max: 5, windowMs: 60000, key: req => `ia-chave:${req.user?.id}`, message: "Muitas tentativas. Aguarde um minuto." });

router.post("/api/admin/ia", admins, limiteChave, handle(async (req, res) => {
    res.json(await assistantService.ativar(req.body?.chave));
}));

router.delete("/api/admin/ia", admins, handle(async (req, res) => {
    res.json(assistantService.desativar());
}));

module.exports = router;
