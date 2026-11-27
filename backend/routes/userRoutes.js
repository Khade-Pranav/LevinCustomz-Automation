import express from "express";
import protect from "../middleware/authMiddleware.js";
import authorizeRoles from "../middleware/roleMiddleware.js";
import {
  getAllDistributors,
  createDistributor,
  updateDistributor,
  toggleDistributorStatus,
  deleteDistributor,
  getDistributorOrders,
  getMyCart,
  updateMyCart,
} from "../controllers/userController.js";

const router = express.Router();

// ── Cart routes (authenticated, any role) ───────────────────────────────────
// IMPORTANT: these must be declared BEFORE /:id routes so they don't get
// swallowed by the param matcher.
router.get("/cart", protect, getMyCart);
router.put("/cart", protect, updateMyCart);

// ── Distributor CRUD (admin only) ───────────────────────────────────────────
router.get(   "/",             protect, authorizeRoles("admin"), getAllDistributors);
router.post(  "/",             protect, authorizeRoles("admin"), createDistributor);
router.put(   "/:id",          protect, authorizeRoles("admin"), updateDistributor);
router.patch( "/:id/status",   protect, authorizeRoles("admin"), toggleDistributorStatus);
router.delete("/:id",          protect, authorizeRoles("admin"), deleteDistributor);

// ── Per-distributor order history (admin only) ───────────────────────────────
router.get("/:id/orders", protect, authorizeRoles("admin"), getDistributorOrders);

export default router;
