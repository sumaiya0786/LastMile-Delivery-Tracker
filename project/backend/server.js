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

app.disable("x-powered-by");
const corsOrigins = new Set([
  "https://lastmile-delivery-tracker-frontend.onrender.com",
  ...(process.env.CORS_ORIGINS || "").split(",").map(origin => origin.trim()).filter(origin => origin && origin !== "*"),
  ...(process.env.NODE_ENV !== "production" ? ["http://localhost:3000", "http://127.0.0.1:3000"] : []),
]);
app.use(cors({ origin: (origin, callback) => callback(null, !origin || corsOrigins.has(origin)), credentials: true }));
// CORS alone does not stop cross-site cookie-authenticated writes.
app.use((req, res, next) => {
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && req.headers.origin && !corsOrigins.has(req.headers.origin)) {
    return res.status(403).json({ detail: "Untrusted request origin" });
  }
  next();
});
app.use(express.json({ limit: "128kb" }));
app.use(cookieParser());

app.get(["/api/", "/api/health"], (req, res) => {
  res.json({ service: "LastMile Delivery Tracker", status: "ok" });
});

app.use("/api/auth", authRoutes);
app.use("/api/meta", metaRoutes);
app.use("/api/pricing", pricingRoutes);
app.use("/api/orders", ordersRoutes);
app.use("/api/agent", agentRoutes);
app.use("/api/admin", adminRoutes);

app.use((req, res) => res.status(404).json({ detail: "Route not found" }));
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.code === 11000) return res.status(409).json({ detail: "This record already exists" });
  if (["ValidationError", "CastError"].includes(err.name)) return res.status(422).json({ detail: "Invalid request data" });
  const status = Number(err.status) >= 400 && Number(err.status) <= 599 ? Number(err.status) : 500;
  if (status >= 500) console.error("[lastmile] request failed", err.name, err.code || "");
  res.status(status).json({ detail: status >= 500 ? "Something went wrong. Please try again." : err.message });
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
  await db.collection("orders").createIndex({ request_key: 1 }, { unique: true, sparse: true });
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
