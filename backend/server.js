import dotenv from "dotenv";
dotenv.config();

import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import connectDB from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import distributorRoutes from "./routes/distributorRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import customerRoutes from "./routes/customerRoutes.js";
import customerOrderRoutes from "./routes/customerOrderRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import stockAlertRoutes from "./routes/stockAlertRoutes.js";
import analyticsRoutes from "./routes/analyticsRoutes.js";
import { initSchedulers } from "./utils/demandScheduler.js";

connectDB();
initSchedulers();

const app = express();

app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:5173",
  credentials: true,
}));
app.use(express.json());
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
  contentSecurityPolicy: false,
}));
app.use(morgan("dev"));

app.use("/api/auth", authRoutes);
app.use("/api/distributors", distributorRoutes);
app.use("/api/products", productRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/users", userRoutes);
app.use("/api/customers", customerRoutes);
app.use("/api/customer-orders", customerOrderRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/stock-alerts", stockAlertRoutes);
app.use("/api/analytics", analyticsRoutes);

app.get("/", (req, res) => {
  res.send("LEVINCUSTOMZ API Running");
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ success: false, message: "Internal Server Error" });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on ${PORT}`);
});
