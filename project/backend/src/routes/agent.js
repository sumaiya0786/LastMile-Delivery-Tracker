import express from "express";
import User from "../models/User.js";
import Order from "../models/Order.js";
import { getCurrentUser, requireRoles } from "../middleware/auth.js";
import * as W from "../lib/workflow.js";

const router = express.Router();



router.patch("/availability", getCurrentUser, requireRoles("agent"), async (req, res, next) => {
  try {
    const { availability } = req.body || {};
    if (!["AVAILABLE", "BUSY", "OFFLINE"].includes(availability)) {
      return res.status(422).json({ detail: "availability must be AVAILABLE, BUSY, or OFFLINE" });
    }
    await User.updateOne({ _id: req.user.id }, { $set: { availability, updated_at: new Date().toISOString() } });
    res.json({ availability });
  } catch (err) {
    next(err);
  }
});

router.get("/stats", getCurrentUser, requireRoles("agent"), async (req, res, next) => {
  try {
    const [active, delivered, exceptions] = await Promise.all([
      Order.countDocuments({ agent_id: req.user.id, status: { $in: W.ACTIVE_ASSIGNMENT_STATUSES } }),
      Order.countDocuments({ agent_id: req.user.id, status: W.DELIVERED }),
      Order.countDocuments({ agent_id: req.user.id, status: { $in: [W.DAMAGED, W.LOST, W.ADDRESS_EXCEPTION, W.FAILED_ATTEMPT] } }),
    ]);
    const me = req.user;
    res.json({
      active,
      delivered,
      exceptions,
      availability: me?.availability || "OFFLINE",
      zone: me?.zone ?? null,
      sim_distance_km: me?.sim_distance_km ?? null,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
