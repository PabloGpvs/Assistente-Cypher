const express = require("express");
const adminService = require("./admin.service");
const repo = require("../../database/repository");
const authMiddleware = require("../auth/auth.middleware");
const { requireRole, canEditCatalog } = require("../shared/permissions");
const { handle, parseId } = require("../shared/http-error");
const HttpError = require("../shared/http-error");
const { SPEC_KEYS } = require("../shared/spec-keys");

const router = express.Router();
const editors = [authMiddleware, requireRole(canEditCatalog)];

function id(req) {
    const value = parseId(req.params.id);
    if (!value) throw new HttpError(400, "Id inválido.");
    return value;
}

// Metadados para o painel montar os formulários
router.get("/api/admin/meta", editors, handle(async (req, res) => {
    res.json({ fields: adminService.FIELDS, specKeys: SPEC_KEYS, mode: repo.modo(), lojas: require("../shared/lojas").LOJAS, loja: req.loja });
}));

router.get("/api/admin/audit", editors, handle(async (req, res) => {
    res.json(await adminService.historico(200));
}));

// Cadastros genéricos: /api/admin/models, /api/admin/versions, /api/admin/specs...
router.get("/api/admin/:table", editors, handle(async (req, res) => {
    res.json(await adminService.list(req.params.table));
}));
router.post("/api/admin/:table", editors, handle(async (req, res) => {
    res.status(201).json(await adminService.create(req.params.table, req.body, req.user));
}));
router.put("/api/admin/:table/:id", editors, handle(async (req, res) => {
    res.json(await adminService.update(req.params.table, id(req), req.body, req.user));
}));
router.delete("/api/admin/:table/:id", editors, handle(async (req, res) => {
    await adminService.remove(req.params.table, id(req), req.user);
    res.status(204).end();
}));

module.exports = router;
