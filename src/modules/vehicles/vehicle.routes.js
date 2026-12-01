const express = require("express");
const vehicleService = require("./vehicle.service");
const authMiddleware = require("../auth/auth.middleware");
const { handle } = require("../shared/http-error");

const router = express.Router();

// Catálogo: GET /api/models?own=true&bodyType=SUV&powertrain=BEV&q=c10
router.get("/api/models", authMiddleware, handle(async (req, res) => {
    const { own, bodyType, powertrain, q } = req.query;
    res.json(await vehicleService.listModels({
        own: own === undefined ? undefined : own === "true",
        bodyType, powertrain, q
    }));
}));

router.get("/api/models/:slug", authMiddleware, handle(async (req, res) => {
    res.json(await vehicleService.getModel(req.params.slug));
}));

router.get("/api/brands", authMiddleware, handle(async (req, res) => {
    res.json(await vehicleService.listBrands());
}));

module.exports = router;
