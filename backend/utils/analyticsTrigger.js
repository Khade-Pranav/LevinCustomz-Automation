import { syncDemandPredictions, retrainDemandModel } from "./demandScheduler.js";

const run = async () => {
  const arg = process.argv[2];
  if (arg === "--sync") {
    console.log("Starting manual prediction sync...");
    try {
      await syncDemandPredictions();
      console.log("Prediction sync completed.");
      process.exit(0);
    } catch (err) {
      console.error("Prediction sync failed:", err.message);
      process.exit(1);
    }
  } else if (arg === "--train") {
    console.log("Starting manual model retraining...");
    try {
      await retrainDemandModel();
      console.log("Model retraining completed.");
      process.exit(0);
    } catch (err) {
      console.error("Model retraining failed:", err.message);
      process.exit(1);
    }
  } else {
    console.log("Levin Customz AI Analytics Trigger");
    console.log("Usage: node utils/analyticsTrigger.js [--sync | --train]");
    process.exit(0);
  }
};

run();
