import express        from "express";
import protect        from "../middleware/authMiddleware.js";
import authorizeRoles from "../middleware/roleMiddleware.js";
import {
  getMyCustomers,
  updateCustomer,
  deleteCustomer,
  getCustomerCatalog,
  getCustomerCart,
  updateCustomerCart,
  getCustomerOrdersHistory,
} from "../controllers/customerController.js";

const router = express.Router();

// ── Customer catalog (public — no auth required for browsing) ─────────────────
router.get("/catalog", getCustomerCatalog);

// ── Customer cart sync (protected — customer only) ─────────────────────────────
router.get( "/cart", protect, authorizeRoles("customer"), getCustomerCart);
router.post("/cart", protect, authorizeRoles("customer"), updateCustomerCart);

// ── Customer management (distributor / admin only) ────────────────────────────
router.get(   "/",    protect, authorizeRoles("admin"), getMyCustomers);
router.get(   "/:id/orders", protect, authorizeRoles("admin"), getCustomerOrdersHistory);
router.put(   "/:id", protect, authorizeRoles("admin"), updateCustomer);
router.delete("/:id", protect, authorizeRoles("admin"), deleteCustomer);

export default router;
