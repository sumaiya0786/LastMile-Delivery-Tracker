import express from "express";
import mongoose from "mongoose";
import User from "../models/User.js";
import Order from "../models/Order.js";
import StatusHistory from "../models/StatusHistory.js";
import { getCurrentUser, requireRoles } from "../middleware/auth.js";
import { assignOrder, applyTransition, pushNotification } from "../lib/services.js";
import * as W from "../lib/workflow.js";

const router = express.Router();
router.use(getCurrentUser, requireRoles("admin"));

function serialize(order) {
  const o = order.toObject ? order.toObject() : { ...order };
  o.id = String(o._id);
  delete o._id;
  delete o.__v;
  return o;
}

async function getOrderOr404(orderId, res) {
  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    res.status(404).json({ detail: "Order not found" });
    return null;
  }
  const order = await Order.findById(orderId);
  if (!order) {
    res.status(404).json({ detail: "Order not found" });
    return null;
  }
  return order;
}

router.get("/stats", async (req, res, next) => {
  try {
    const total = await Order.countDocuments({});
    const byStatus = {};
    for (const s of W.ALL_STATUSES) {
      const c = await Order.countDocuments({ status: s });
      if (c) byStatus[s] = c;
    }
    res.json({
      total_orders: total,
      by_status: byStatus,
      awaiting_confirmation: await Order.countDocuments({ status: W.CREATED }),
      pending_assignment: await Order.countDocuments({ status: W.PENDING_ASSIGNMENT }),
      exceptions: await Order.countDocuments({ status: { $in: [W.DAMAGED, W.LOST, W.ADDRESS_EXCEPTION, W.CANCELLATION_REQUESTED] } }),
      needs_review: await Order.countDocuments({ needs_admin_review: true }),
      in_flight: await Order.countDocuments({ status: { $in: [W.ASSIGNED, W.PICKED_UP, W.IN_TRANSIT, W.OUT_FOR_DELIVERY, W.RESCHEDULED] } }),
      delivered: await Order.countDocuments({ status: W.DELIVERED }),
      agents_available: await User.countDocuments({ role: "agent", availability: "AVAILABLE" }),
      agents_total: await User.countDocuments({ role: "agent" }),
    });
  } catch (err) {
    next(err);
  }
});

router.get("/agents", async (req, res, next) => {
  try {
    const docs = await User.find({ role: "agent" }).sort({ name: 1 }).lean();
    const out = [];
    for (const d of docs) {
      const aid = String(d._id);
      out.push({
        id: aid,
        name: d.name,
        email: d.email,
        phone: d.phone ?? null,
        zone: d.zone ?? null,
        availability: d.availability || "OFFLINE",
        sim_distance_km: d.sim_distance_km ?? null,
        priority: d.priority ?? null,
        active: d.active !== false,
        active_orders: await Order.countDocuments({ agent_id: aid, status: { $in: [W.ASSIGNED, W.PICKED_UP, W.IN_TRANSIT, W.OUT_FOR_DELIVERY] } }),
        delivered: await Order.countDocuments({ agent_id: aid, status: W.DELIVERED }),
      });
    }
    res.json(out);
  } catch (err) {
    next(err);
  }
});

router.get("/users", async (req, res, next) => {
  try {
    const docs = await User.find({}).sort({ role: 1 }).lean();
    res.json(
      docs.map((d) => ({
        id: String(d._id), name: d.name, email: d.email, role: d.role,
        phone: d.phone ?? null, zone: d.zone ?? null, active: d.active !== false, availability: d.availability ?? null,
      }))
    );
  } catch (err) {
    next(err);
  }
});

router.patch("/users/:id/active", async (req, res, next) => {
  try {
    const active = Boolean(req.body?.active ?? true);
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ detail: "User not found" });
    if (target.role === "admin") return res.status(400).json({ detail: "Admin accounts cannot be deactivated" });
    await User.updateOne({ _id: req.params.id }, { $set: { active } });
    res.json({ id: req.params.id, active });
  } catch (err) {
    next(err);
  }
});

router.post("/orders/:id/confirm", async (req, res, next) => {
  try {
    const order = await getOrderOr404(req.params.id, res);
    if (!order) return;
    const err = W.validateTransition(order, W.CONFIRMED, "admin");
    if (err) return res.status(409).json({ detail: err });
    await applyTransition(order, W.CONFIRMED, req.user, "Order confirmed by admin");
    const updated = await getOrderOr404(req.params.id, res);
    res.json(serialize(updated));
  } catch (err) {
    next(err);
  }
});

router.post("/orders/:id/auto-assign", async (req, res, next) => {
  try {
    const order = await getOrderOr404(req.params.id, res);
    if (!order) return;
    if (![W.CONFIRMED, W.PENDING_ASSIGNMENT].includes(order.status)) {
      return res.status(409).json({ detail: `Auto-assignment requires status CONFIRMED or PENDING_ASSIGNMENT (currently ${order.status})` });
    }
    const { status, agent } = await assignOrder(order, req.user);
    const updated = await getOrderOr404(req.params.id, res);
    res.json({ status, agent: agent ? { id: String(agent._id), name: agent.name } : null, order: serialize(updated) });
  } catch (err) {
    next(err);
  }
});

router.post("/orders/:id/assign", async (req, res, next) => {
  try {
    const order = await getOrderOr404(req.params.id, res);
    if (!order) return;
    if (![W.CONFIRMED, W.PENDING_ASSIGNMENT, W.ASSIGNED].includes(order.status)) {
      return res.status(409).json({ detail: `Cannot reassign an order in status ${order.status} (pre-pickup only)` });
    }
    const { agent_id: agentId, reason } = req.body || {};
    if (!agentId) return res.status(422).json({ detail: "agent_id is required" });
    const agent = await User.findOne({ _id: agentId, role: "agent" });
    if (!agent) return res.status(404).json({ detail: "Agent not found" });
    if (!agent.active) return res.status(400).json({ detail: "This agent is deactivated" });
    if (agent.availability !== "AVAILABLE") {
      return res.status(400).json({ detail: `${agent.name} is ${agent.availability || "OFFLINE"} and cannot take new deliveries` });
    }
    await assignOrder(order, req.user, agent, reason || "Manual assignment by admin");
    const updated = await getOrderOr404(req.params.id, res);
    res.json({ status: updated.status, order: serialize(updated) });
  } catch (err) {
    next(err);
  }
});

router.post("/orders/:id/override", async (req, res, next) => {
  try {
    const order = await getOrderOr404(req.params.id, res);
    if (!order) return;
    const { to_status: toStatus, reason } = req.body || {};
    if (!W.ALL_STATUSES.includes(toStatus)) return res.status(400).json({ detail: "Unknown status" });
    if (!reason || reason.trim().length < 5) return res.status(422).json({ detail: "A reason (min 5 characters) is required" });
    if (toStatus === order.status) return res.status(409).json({ detail: `Order is already ${order.status}` });

    const bypassed = !(order.status in W.TRANSITIONS && toStatus in (W.TRANSITIONS[order.status] || {}));
    await applyTransition(order, toStatus, req.user, reason, null, { override: true, bypassed_matrix: bypassed });
    await pushNotification(order.customer_id, "Admin override applied", `Order ${order.tracking_id} was set to ${toStatus}. Reason: ${reason}`, req.params.id, "warning");

    const updated = await getOrderOr404(req.params.id, res);
    res.json(serialize(updated));
  } catch (err) {
    next(err);
  }
});

router.get("/audit", async (req, res, next) => {
  try {
    const limit = Number(req.query.limit) || 100;
    const docs = await StatusHistory.find({}).sort({ created_at: -1 }).limit(limit).lean();
    res.json(docs.map((d) => ({ ...d, id: String(d._id), _id: undefined })));
  } catch (err) {
    next(err);
  }
});

export default router;
