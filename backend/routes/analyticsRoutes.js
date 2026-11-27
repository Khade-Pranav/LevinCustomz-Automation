import express from "express";
import { 
  getAIAnalytics, 
  triggerSyncPredictions, 
  triggerRetrainModel 
} from "../controllers/analyticsController.js";
import protect from "../middleware/authMiddleware.js";
import authorizeRoles from "../middleware/roleMiddleware.js";

const router = express.Router();

router.get("/", protect, authorizeRoles("admin"), getAIAnalytics);
router.post("/sync-predictions", protect, authorizeRoles("admin"), triggerSyncPredictions);
router.post("/retrain", protect, authorizeRoles("admin"), triggerRetrainModel);

export default router;
