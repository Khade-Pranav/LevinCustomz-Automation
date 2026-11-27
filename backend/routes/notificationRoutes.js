import express from "express";
import {
  createNotification,
  getNotifications,
  clearNotifications,
  markAdminOnline,
} from "../controllers/notificationController.js";
import protect from "../middleware/authMiddleware.js";
import authorizeRoles from "../middleware/roleMiddleware.js";

const router = express.Router();

router.post("/", createNotification);
router.get("/", protect, authorizeRoles("admin", "distributor"), getNotifications);
router.delete("/", protect, authorizeRoles("admin", "distributor"), clearNotifications);
router.post("/online", protect, authorizeRoles("admin", "distributor"), markAdminOnline);

export default router;
