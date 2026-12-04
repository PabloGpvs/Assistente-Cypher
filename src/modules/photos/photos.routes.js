const express = require("express");
const fotos = require("./photos.service");
const authMiddleware = require("../auth/auth.middleware");
const { requireRole, canManageUsers } = require("../shared/permissions");
const { handle } = require("../shared/http-error");

const router = express.Router();
const admins = [authMiddleware, requireRole(canManageUsers)]; // só ADMIN

router.get("/api/models/:slug/photos", authMiddleware, handle(async (req, res) => {
    await fotos.iniciar();
    res.json(fotos.listar(req.params.slug));
}));

// Fotos guardadas no banco (no modo demonstração quem serve é o express.static, antes daqui).
// Público como antes, porque a página de simulação do cliente mostra a foto sem login.
router.get("/uploads/modelos/:slug/:file", handle(async (req, res, next) => {
    const foto = await fotos.abrir(req.params.slug, req.params.file);
    if (!foto) return next();
    res.set("Cache-Control", "public, max-age=604800, immutable"); // o nome muda quando a foto muda
    res.type(foto.mime).send(Buffer.from(foto.data));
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
