const express = require("express");
const fotos = require("./photos.service");
const authMiddleware = require("../auth/auth.middleware");
const { requireRole, canManageUsers } = require("../shared/permissions");
const { handle } = require("../shared/http-error");

const router = express.Router();
const admins = [authMiddleware, requireRole(canManageUsers)]; // só ADMIN

router.get("/api/models/:slug/photos", authMiddleware, handle(async (req, res) => {
    res.json(fotos.listar(req.params.slug));
}));
router.post("/api/admin/photos", express.json({ limit: "8mb" }), admins, handle(async (req, res) => {
    res.status(201).json(await fotos.enviar(req.body, req.user));
}));
router.post("/api/admin/photos/:slug/:file/capa", admins, handle(async (req, res) => {
    res.json(await fotos.definirCapa(req.params.slug, req.params.file, req.user));
}));
router.delete("/api/admin/photos/:slug/:file", admins, handle(async (req, res) => {
    await fotos.excluir(req.params.slug, req.params.file, req.user);
    res.status(204).end();
}));

module.exports = router;
