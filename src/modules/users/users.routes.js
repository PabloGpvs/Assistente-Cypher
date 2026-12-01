const express = require("express");
const users = require("./users.service");
const authMiddleware = require("../auth/auth.middleware");
const { requireRole, canManageUsers } = require("../shared/permissions");
const { handle, parseId } = require("../shared/http-error");
const HttpError = require("../shared/http-error");

const router = express.Router();
const admins = [authMiddleware, requireRole(canManageUsers)];

function id(req) {
    const value = parseId(req.params.id);
    if (!value) throw new HttpError(400, "Id inválido.");
    return value;
}

router.get("/api/admin/users", admins, handle(async (req, res) => {
    res.json(await users.listar());
}));
router.post("/api/admin/users", admins, handle(async (req, res) => {
    res.status(201).json(await users.criar(req.body, req.user));
}));
router.put("/api/admin/users/:id", admins, handle(async (req, res) => {
    res.json(await users.editar(id(req), req.body, req.user));
}));
router.patch("/api/admin/users/:id/role", admins, handle(async (req, res) => {
    res.json(await users.alterarPerfil(id(req), req.body?.role, req.user));
}));
router.patch("/api/admin/users/:id/status", admins, handle(async (req, res) => {
    res.json(await users.alterarStatus(id(req), req.body?.active, req.user));
}));
router.post("/api/admin/users/:id/password", admins, handle(async (req, res) => {
    res.json(await users.redefinirSenha(id(req), req.body, req.user));
}));
router.delete("/api/admin/users/:id", admins, handle(async (req, res) => {
    await users.excluir(id(req), req.user);
    res.status(204).end();
}));

module.exports = router;
