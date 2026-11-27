import express from "express";
import {
  getProducts,
  addProduct,
  updateProduct,
  deleteProduct,
  updateStock,
} from "../controllers/productController.js";

import protect from "../middleware/authMiddleware.js";
import authorizeRoles from "../middleware/roleMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";

const router = express.Router();

router.get("/", protect, getProducts);
router.post("/", protect, authorizeRoles("admin"), upload.array("images", 5), addProduct);
router.put("/:id", protect, authorizeRoles("admin"), upload.array("images", 5), updateProduct);
router.patch("/:id/stock", protect, authorizeRoles("admin"), updateStock);
router.delete("/:id", protect, authorizeRoles("admin"), deleteProduct);


export default router;
