const express = require("express");
const cors = require("cors");
const path = require("path");

const repo = require("./database/repository");
const authRoutes = require("./modules/auth/auth.routes");
const vehicleRoutes = require("./modules/vehicles/vehicle.routes");
const comparatorRoutes = require("./modules/comparator/comparator.routes");
const knowledgeRoutes = require("./modules/knowledge/knowledge.routes");
const assistantRoutes = require("./modules/assistant/assistant.routes");
const salesRoutes = require("./modules/sales/sales.routes");
const usersRoutes = require("./modules/users/users.routes");
const photosRoutes = require("./modules/photos/photos.routes");
const adminRoutes = require("./modules/admin/admin.routes");
const proposalsRoutes = require("./modules/proposals/proposals.routes");
const crmRoutes = require("./modules/crm/crm.routes");
const trainingRoutes = require("./modules/training/training.routes");
const recomendacaoRoutes = require("./modules/recomendacao/recomendacao.routes");
const condicoesRoutes = require("./modules/condicoes/condicoes.routes");
const copilotoRoutes = require("./modules/copiloto/copiloto.routes");
const perguntasRoutes = require("./modules/perguntas/perguntas.routes");
const novidadesRoutes = require("./modules/novidades/novidades.routes");
const compactar = require("./modules/shared/compactar");

const app = express();

// No Render (nuvem) o acesso passa por um proxy: assim o req.ip é o do aparelho de quem acessa,
// e o limite de tentativas de login vale por pessoa, não para todos juntos.
if (process.env.RENDER || process.env.TRUST_PROXY) app.set("trust proxy", 1);

// Fotos dos modelos: carrega o índice (e importa as fotos da pasta para o banco na primeira vez)
require("./modules/photos/photos.service").iniciar();

app.use(cors());
// Tudo que é texto sai compactado (Brotli/gzip): a tela abre bem mais rápido no 4G
app.use(compactar.respostas);
const json1mb = express.json({ limit: "1mb" });
// O envio de fotos tem limite próprio (8 MB), definido na rota
app.use((req, res, next) => (req.path === "/api/admin/photos" ? next() : json1mb(req, res, next)));

// Conta do custo de uso: o mesmo arquivo serve o servidor e a calculadora no navegador
app.get("/js/custo-uso.js", (req, res) => res.sendFile(path.join(__dirname, "modules/shared/custo-uso.js")));

// Links antigos de proposta continuam abrindo (a página agora é simulacao.html)
app.get("/proposta.html", (req, res) => res.redirect(301, `/simulacao.html${req.url.slice(req.path.length)}`));
// Telas que saíram do menu: o painel de vendas não existe mais; o Copiloto agora é só a extensão do WhatsApp
app.get("/vendas.html", (req, res) => res.redirect(301, "/"));
app.get("/copiloto.html", (req, res) => res.redirect(301, "/instalar-copiloto.html"));

// Download da extensão do Copiloto do WhatsApp (com o endereço deste servidor já preenchido)
app.use(copilotoRoutes);

// Telas (HTML/CSS/JS): primeiro a versão compactada; fotos e fontes vão direto
app.use(compactar.estaticos(path.join(__dirname, "../public")));
app.use(express.static(path.join(__dirname, "../public")));

app.get("/api/health", (req, res) => {
    res.json({ ok: true, mode: repo.modo(), ai: Boolean(process.env.ANTHROPIC_API_KEY) });
});

// Cada módulo registra as próprias rotas
app.use(authRoutes);
app.use(vehicleRoutes);
app.use(comparatorRoutes);
app.use(knowledgeRoutes);
app.use(assistantRoutes);
app.use(salesRoutes);
app.use(photosRoutes);
app.use(proposalsRoutes);
app.use(crmRoutes);
app.use(trainingRoutes);
app.use(recomendacaoRoutes);
app.use(condicoesRoutes);
app.use(perguntasRoutes);
app.use(novidadesRoutes);
app.use(usersRoutes); // antes do admin: /api/admin/users não cai no cadastro genérico
app.use(adminRoutes);

app.use((req, res) => {
    res.status(404).json({ error: "Rota não encontrada." });
});

// Tratamento central de erros: HttpError vira a resposta com o status dele,
// o resto vira 500 sem expor detalhes internos.
// eslint-disable-next-line no-unused-vars
app.use((error, req, res, next) => {
    if (error.type === "entity.parse.failed") {
        return res.status(400).json({ error: "JSON inválido no corpo da requisição." });
    }
    // Violação de campo único no Prisma (ex.: slug repetido)
    if (error.code === "P2002") {
        return res.status(409).json({ error: "Já existe um registro com esse valor único (ex.: slug)." });
    }
    if (error.code === "P2003") {
        return res.status(400).json({ error: "Referência inválida: o registro relacionado não existe." });
    }
    if (error.status && error.status < 600) {
        return res.status(error.status).json({ error: error.message, ...(error.existente ? { existente: error.existente } : {}) });
    }

    console.error(error);
    res.status(500).json({ error: "Erro interno no servidor." });
});

module.exports = app;
