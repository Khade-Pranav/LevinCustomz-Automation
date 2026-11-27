import express from "express";
import { loginUser, changePassword, getMe, registerCustomer } from "../controllers/authController.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/login",           loginUser);
router.post("/register",        registerCustomer);   // public — customer self-registration
router.get("/me",  protect,     getMe);
router.put("/change-password", protect, changePassword);

export default router;
