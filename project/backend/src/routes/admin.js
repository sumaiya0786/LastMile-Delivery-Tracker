import express from "express";
import mongoose from "mongoose";
import User from "../models/User.js";
import Order from "../models/Order.js";
import StatusHistory from "../models/StatusHistory.js";
import { getCurrentUser, requireRoles } from "../middleware/auth.js";
import { assignOrder, applyTransition, pushNotification, serializeOrder } from "../lib/services.js";
import * as W from "../lib/workflow.js";

const router = express.Router();
router.use(getCurrentUser, requireRoles("admin"));

const serialize = (order) => serializeOrder(order);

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
    const [groups, agentsAvailable, agentsTotal] = await Promise.all([
      Order.aggregate([{ $group: { _id: "$status", count: { $sum: 1 }, review: { $sum: { $cond: ["$needs_admin_review", 1, 0] } } } }]),
      User.countDocuments({ role: "agent", active: true, availability: "AVAILABLE" }),
      User.countDocuments({ role: "agent" }),
    ]);
    const byStatus = Object.fromEntries(groups.map(g => [g._id, g.count]));
    const count = (...statuses) => statuses.reduce((sum, status) => sum + (byStatus[status] || 0), 0);
    res.json({
      total_orders: groups.reduce((sum, g) => sum + g.count, 0), by_status: byStatus,
      awaiting_confirmation: count(W.CREATED), pending_assignment: count(W.PENDING_ASSIGNMENT),
      exceptions: count(W.DAMAGED, W.LOST, W.ADDRESS_EXCEPTION, W.CANCELLATION_REQUESTED),
      needs_review: groups.reduce((sum, g) => sum + g.review, 0),
      in_flight: count(W.ASSIGNED, W.PICKED_UP, W.IN_TRANSIT, W.OUT_FOR_DELIVERY, W.RESCHEDULED),
      delivered: count(W.DELIVERED), agents_available: agentsAvailable, agents_total: agentsTotal,
    });
  } catch (err) {
    next(err);
  }
});

router.get("/agents", async (req, res, next) => {
  try {
    const [docs, counts] = await Promise.all([
      User.find({ role: "agent" }).select("-password_hash").sort({ name: 1 }).lean(),
      Order.aggregate([{ $match: { agent_id: { $ne: null } } }, { $group: {
        _id: "$agent_id",
        active: { $sum: { $cond: [{ $in: ["$status", W.ACTIVE_ASSIGNMENT_STATUSES] }, 1, 0] } },
        delivered: { $sum: { $cond: [{ $eq: ["$status", W.DELIVERED] }, 1, 0] } },
      } }]),
    ]);
    const countsByAgent = new Map(counts.map(c => [c._id, c]));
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
        active_orders: countsByAgent.get(aid)?.active || 0,
        delivered: countsByAgent.get(aid)?.delivered || 0,
      });
    }
    res.json(out);
  } catch (err) {
    next(err);
  }
});

router.get("/users", async (req, res, next) => {
  try {
    const docs = await User.find({}).select("-password_hash").sort({ role: 1 }).lean();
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
    const active = req.body?.active;
    if (typeof active !== "boolean") return res.status(422).json({ detail: "active must be a boolean" });
    if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(404).json({ detail: "User not found" });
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
    if (!mongoose.isObjectIdOrHexString(agentId)) return res.status(422).json({ detail: "agent_id is required" });
    const agent = await User.findOne({ _id: agentId, role: "agent" });
    if (!agent) return res.status(404).json({ detail: "Agent not found" });
    if (!agent.active) return res.status(400).json({ detail: "This agent is deactivated" });
    if (agent.availability !== "AVAILABLE") {
      return res.status(400).json({ detail: `${agent.name} is ${agent.availability || "OFFLINE"} and cannot take new deliveries` });
    }
    if (reason != null && (typeof reason !== "string" || reason.length > 500)) return res.status(422).json({ detail: "Invalid reason" });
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
    if (typeof reason !== "string" || reason.trim().length < 5 || reason.length > 500) return res.status(422).json({ detail: "A reason (min 5 characters) is required" });
    if (toStatus === order.status) return res.status(409).json({ detail: `Order is already ${order.status}` });

    if (toStatus === W.ASSIGNED || toStatus === W.RESCHEDULED) return res.status(409).json({ detail: "Use the assignment or reschedule action instead." });
    if (W.TERMINAL_STATUSES.has(order.status)) return res.status(409).json({ detail: "Completed orders cannot be reopened." });
    if ([W.PICKED_UP, W.IN_TRANSIT, W.OUT_FOR_DELIVERY].includes(toStatus) && !order.agent_id) return res.status(409).json({ detail: "Assign an agent before moving this order." });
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
    const limit = Math.max(1, Math.min(500, Number.parseInt(req.query.limit, 10) || 100));
    const docs = await StatusHistory.find({}).sort({ created_at: -1 }).limit(limit).lean();
    res.json(docs.map((d) => ({ ...d, id: String(d._id), _id: undefined })));
  } catch (err) {
    next(err);
  }
});

export default router;
