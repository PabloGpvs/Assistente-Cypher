// Selo de novidade: o que mudou no Mercado e nas Condições especiais desde a última visita do vendedor.
// Cada aparelho guarda quando viu cada tela; aqui só responde o que é mais novo que essas datas.
// GET /api/novidades?mercado=<data ISO>&condicoes=<data ISO>

const express = require("express");
const repo = require("../../database/repository");
const condicoes = require("../condicoes/condicoes.service");
const authMiddleware = require("../auth/auth.middleware");
const { handle } = require("../shared/http-error");

const router = express.Router();

const data = v => {
    const d = new Date(v);
    return v && !Number.isNaN(d.getTime()) ? d.getTime() : null;
};

router.get("/api/novidades", authMiddleware, handle(async (req, res) => {
    const desdeMercado = data(req.query.mercado);
    const desdeCond = data(req.query.condicoes);
    const agora = Date.now();

    // Mercado: pela data do acontecimento (o catálogo é recarregado com as fichas e perde a data de cadastro)
    const cat = await repo.catalog();
    const mercado = desdeMercado == null ? [] : cat.market
        .filter(e => { const t = new Date(e.date).getTime(); return t > desdeMercado && t <= agora + 86400000; })
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 8)
        .map(e => ({ id: e.id, tipo: "mercado", kind: e.kind, titulo: e.title, quando: e.date }));

    // Condições especiais da loja: cadastradas ou alteradas depois da última visita
    const conds = desdeCond == null ? [] : (await condicoes.listar(req.user)).condicoes
        .filter(c => new Date(c.updatedAt || c.createdAt).getTime() > desdeCond)
        .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
        .slice(0, 8)
        .map(c => ({ id: c.id, tipo: "condicoes", titulo: `${c.vehicle || c.title || "Condição especial"}${c.price ? ` por R$ ${Math.round(c.price).toLocaleString("pt-BR")}` : ""}`, publico: c.audience, quando: c.updatedAt || c.createdAt }));

    res.json({ mercado, condicoes: conds, total: mercado.length + conds.length });
}));

module.exports = router;
