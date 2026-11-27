import express from "express";
import protect from "../middleware/authMiddleware.js";
import authorizeRoles from "../middleware/roleMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";
import {
  placeCustomerOrder,
  getMyCustomerOrders,
  getAllCustomerOrders,
  getDistributorCustomerOrders,
  updateCustomerOrderStatus,
  recordCustomerPayment,
  notifyCustomerOnlinePayment,
  verifyCustomerPayment,
} from "../controllers/customerOrderController.js";

const router = express.Router();

// Customer: place order
router.post("/", protect, authorizeRoles("customer"), upload.single("chequeImage"), placeCustomerOrder);

// Customer: my own orders
router.get("/mine", protect, authorizeRoles("customer"), getMyCustomerOrders);

// Admin: all customer orders
router.get("/", protect, authorizeRoles("admin"), getAllCustomerOrders);

// Distributor: all customer orders (for bill print)
router.get("/distributor", protect, authorizeRoles("distributor"), getDistributorCustomerOrders);

// Admin: approve or reject
router.put("/:id/status", protect, authorizeRoles("admin"), updateCustomerOrderStatus);

// Admin: record subsequent payment
router.post("/:id/payments", protect, authorizeRoles("admin"), recordCustomerPayment);

// Admin: verify pending payment
router.post("/:id/verify-payment", protect, authorizeRoles("admin"), verifyCustomerPayment);

// Customer: notify subsequent online payment
router.post("/:id/notify-online", protect, authorizeRoles("customer"), upload.single("chequeImage"), notifyCustomerOnlinePayment);

export default router;
