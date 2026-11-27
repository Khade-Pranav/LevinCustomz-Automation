import express from "express";
import { getStockAlerts } from "../controllers/stockAlertController.js";
import protect from "../middleware/authMiddleware.js";
import authorizeRoles from "../middleware/roleMiddleware.js";

const router = express.Router();

router.get("/", protect, authorizeRoles("admin"), getStockAlerts);

export default router;
