import cron from "node-cron";
import axios from "axios";
import Product from "../models/Product.js";
import User from "../models/User.js";

// AI FastAPI Service Base URL
const AI_SERVICE_URL = process.env.AI_SERVICE_URL || "http://127.0.0.1:8000";

// Helper function to sync predictions on demand
export const syncDemandPredictions = async () => {
  try {
    console.log("Triggering on-demand prediction sync...");
    const products = await Product.find({});
    const targetMonth = new Date().getMonth() + 2; // Next month (1-12 index)
    const monthVal = targetMonth > 12 ? 1 : targetMonth;

    let successCount = 0;
    for (const prod of products) {
      try {
        // Query prediction from Python FastAPI
        // Since we want general demand forecast, we predict with aggregate features
        const response = await axios.post(`${AI_SERVICE_URL}/predict-demand`, {
          product_id: prod._id.toString(),
          buyer_id: "unknown",
          area: "Unknown",
          month: monthVal,
          order_type: "distributor"
        }, { timeout: 3000 });

        prod.predictedDemand = response.data.predicted_quantity || 0;
        await prod.save();
        successCount++;
      } catch (err) {
        console.error(`Prediction failed for product ${prod.name}: ${err.message}`);
        // Fallback: simple prediction based on default lowStockLimit
        prod.predictedDemand = Math.max(prod.predictedDemand || 0, prod.lowStockLimit * 1.5);
        await prod.save();
      }
    }
    console.log(`Synced demand predictions for ${successCount}/${products.length} products.`);
    return { success: true, count: successCount };
  } catch (error) {
    console.error("Critical error in syncDemandPredictions:", error.message);
    throw error;
  }
};

// Retrain the model on-demand
export const retrainDemandModel = async () => {
  try {
    console.log("Triggering AI model retraining...");
    const response = await axios.post(`${AI_SERVICE_URL}/train`, {}, { timeout: 60000 });
    console.log("Model retrained successfully:", response.data);
    return { success: true, message: response.data.message };
  } catch (error) {
    console.error("Model retraining failed:", error.message);
    throw error;
  }
};

// Initialize Schedulers
export const initSchedulers = () => {
  console.log("Initializing AI schedulers...");

  // 1. Run predictions sync daily at midnight (00:00)
  cron.schedule("0 0 * * *", async () => {
    console.log("Running scheduled daily prediction sync...");
    try {
      await syncDemandPredictions();
    } catch (err) {
      console.error("Scheduled prediction sync failed:", err.message);
    }
  });

  // 2. Retrain the machine learning model weekly on Sundays at 02:00 AM
  cron.schedule("0 2 * * 0", async () => {
    console.log("Running scheduled weekly model retraining...");
    try {
      await retrainDemandModel();
      // Sync predictions immediately after training completes
      await syncDemandPredictions();
    } catch (err) {
      console.error("Scheduled weekly retraining failed:", err.message);
    }
  });
};
