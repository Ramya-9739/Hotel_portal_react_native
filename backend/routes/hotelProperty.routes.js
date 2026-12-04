const express = require("express");
const router = express.Router();
const ctrl = require("../controllers/hotelProperty.controller");
const authMiddleware = require("../middleware/auth.middleware");

// 1. Public Guest Route (Returns active public hotels from DB)
router.get("/public", ctrl.getPublic);

// 2. External Discovery (Requires Admin auth; photo stream remains public for img tags)
router.get("/discover", authMiddleware, ctrl.discover);
router.get("/place-details/:placeId", authMiddleware, ctrl.getPlaceDetails);
router.get("/place-photo", ctrl.getPlacePhoto);

// 3. Protected Private Hotel Management Routes (Strict Ownership & Multi-Tenant Scoping)
router.get("/search", authMiddleware, ctrl.search);
router.get("/", authMiddleware, ctrl.getAll);
router.get("/:id", authMiddleware, ctrl.getById);
router.post("/", authMiddleware, ctrl.create);
router.put("/:id", authMiddleware, ctrl.update);
router.delete("/:id", authMiddleware, ctrl.remove);

module.exports = router;
