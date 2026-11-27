import express from "express";
import {
  placeOrder,
  getAllOrders,
  getMyOrders,
  updateOrderStatus,
  recordPayment,
  submitChequePayment,
  notifyOnlinePayment,
  verifyPayment,
  ocrCheque,
} from "../controllers/orderController.js";
import protect from "../middleware/authMiddleware.js";
import authorizeRoles from "../middleware/roleMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";

const router = express.Router();

router.get("/", protect, authorizeRoles("admin"), getAllOrders);
router.get("/mine", protect, authorizeRoles("distributor"), getMyOrders);
router.post("/", protect, authorizeRoles("distributor"), upload.single("chequeImage"), placeOrder);
router.post("/ocr", protect, authorizeRoles("distributor"), upload.single("chequeImage"), ocrCheque);
router.put("/:id/status", protect, authorizeRoles("admin"), updateOrderStatus);
router.post("/:id/payments", protect, authorizeRoles("admin"), recordPayment);
router.post("/:id/verify-payment", protect, authorizeRoles("admin"), verifyPayment);
router.post("/:id/submit-cheque", protect, authorizeRoles("distributor"), upload.single("chequeImage"), submitChequePayment);
router.post("/:id/notify-online", protect, authorizeRoles("distributor"), upload.single("chequeImage"), notifyOnlinePayment);

export default router;
