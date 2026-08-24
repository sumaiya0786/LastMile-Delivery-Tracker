import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";

import { connectDB } from "./src/lib/db.js";
import { seed } from "./src/lib/seed.js";

import authRoutes from "./src/routes/auth.js";
import metaRoutes from "./src/routes/meta.js";
import pricingRoutes from "./src/routes/pricing.js";
import ordersRoutes from "./src/routes/orders.js";
import agentRoutes from "./src/routes/agent.js";
import adminRoutes from "./src/routes/admin.js";

const app = express();

const corsOrigins = (process.env.CORS_ORIGINS || "*").split(",");
app.use(
  cors({
    origin: corsOrigins.includes("*") ? true : corsOrigins,
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

app.get("/api/", (req, res) => {
  res.json({ service: "LastMile Delivery Tracker", status: "ok" });
});

app.use("/api/auth", authRoutes);
app.use("/api/meta", metaRoutes);
app.use("/api/pricing", pricingRoutes);
app.use("/api/orders", ordersRoutes);
app.use("/api/agent", agentRoutes);
app.use("/api/admin", adminRoutes);

// Fallback error handler -> always respond in the { detail } shape the frontend expects
app.use((err, req, res, next) => {
  // eslint-disable-next-line no-console
  console.error(err);
  res.status(err.status || 500).json({ detail: err.message || "Internal server error" });
});

const PORT = process.env.PORT || 8000;

async function start() {
  await connectDB();

  const db = mongoose.connection.db;
  await db.collection("users").createIndex("email", { unique: true });
  await db.collection("users").createIndex({ role: 1, availability: 1, zone: 1 });
  await db.collection("orders").createIndex("tracking_id", { unique: true });
  await db.collection("orders").createIndex({ customer_id: 1, created_at: -1 });
  await db.collection("orders").createIndex({ agent_id: 1, status: 1 });
  await db.collection("orders").createIndex({ status: 1, destination_zone: 1 });
  await db.collection("orders").createIndex("dedupe_key");
  await db.collection("statushistories").createIndex({ order_id: 1, created_at: 1 });
  await db.collection("assignments").createIndex({ order_id: 1, created_at: -1 });
  await db.collection("notifications").createIndex({ user_id: 1, created_at: -1 });
  await db.collection("loginattempts").createIndex("identifier");

  await seed();

  app.listen(PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`[lastmile] backend ready on port ${PORT}`);
  });
}

start().catch((err) => {
  // eslint-disable-next-line no-console
  console.error("Failed to start server:", err);
  process.exit(1);
});
