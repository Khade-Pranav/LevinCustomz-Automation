import express from "express";
import { loginDistributor } from "../controllers/distributorController.js";

const router = express.Router();

router.post("/login", loginDistributor);

export default router;
