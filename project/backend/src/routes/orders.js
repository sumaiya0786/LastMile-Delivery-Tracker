import express from "express";
import { createHash } from "node:crypto";
import mongoose from "mongoose";
import Order from "../models/Order.js";
import User from "../models/User.js";
import StatusHistory from "../models/StatusHistory.js";
import { getCurrentUser, requireRoles } from "../middleware/auth.js";
import { zoneForArea, ZONES } from "../lib/zones.js";
import { badRequest, calculatePrice, quoteForOrder } from "../lib/pricing.js";
import { genOtp, genTrackingId, logEvent, applyTransition, pushNotification, serializeOrder, updateOrder } from "../lib/services.js";
import * as W from "../lib/workflow.js";

const router = express.Router();
router.use(getCurrentUser);
const pendingSubmissions = new Set();
const hash = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const fail = (message, status = 409) => { throw badRequest(message, status); };
const requiredText = (value, field, min = 1, max = 1000) => {
  if (typeof value !== "string" || value.trim().length < min || value.trim().length > max) {
    fail(`${field} must be ${min}–${max} characters`, 422);
  }
  return value.trim();
};
const reasonText = (reason) => requiredText(reason, "Reason", 3, 500);
const detail = (order, user) => ({
  ...serializeOrder(order, user, true),
  allowed_transitions: W.availableTransitions(order, user.role),
});

async function visibleOrder(req) {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) fail("Order not found", 404);
  const order = await Order.findById(req.params.id);
  if (!order) fail("Order not found", 404);
  const { role, id } = req.user;
  if (role !== "admin" && !(role === "customer" && order.customer_id === id) &&
      !(role === "agent" && order.agent_id === id)) fail("You do not have access to this order", 403);
  return order;
}

function checkTransition(order, status, role) {
  const error = W.validateTransition(order, status, role);
  if (error) fail(error);
}

async function currentDetail(req, res) {
  res.json(detail(await visibleOrder(req), req.user));
}

router.post("/", requireRoles("customer", "admin"), async (req, res) => {
  const p = req.body || {};
  const { origin_zone, destination_zone, parcel, breakdown } = quoteForOrder(p);
  const fields = {};
  for (const [key, min, max] of [
    ["pickup_address", 5, 1000], ["delivery_address", 5, 1000],
    ["receiver_name", 1, 150], ["receiver_phone", 1, 40], ["package_description", 1, 1000],
  ]) fields[key] = requiredText(p[key], key.replaceAll("_", " "), min, max);
  let customerId = req.user.id;
  let customerName = req.user.name;
  if (req.user.role === "admin") {
    if (!mongoose.isObjectIdOrHexString(p.customer_id)) fail("Valid customer_id is required", 400);
    const customer = await User.findOne({ _id: p.customer_id, role: "customer", active: { $ne: false } }).select("name").lean();
    if (!customer) fail("Customer not found", 404);
    customerId = String(customer._id);
    customerName = customer.name;
  }
  const requestKey = p.idempotency_key == null ? undefined :
    hash([customerId, requiredText(p.idempotency_key, "Idempotency key", 1, 128)]);
  const fp = hash([customerId, p.origin_area, p.destination_area, parcel, fields]);
  const lockKey = requestKey || fp;
  if (pendingSubmissions.has(lockKey)) fail("Order is already being submitted. Please retry in a moment.");
  pendingSubmissions.add(lockKey);
  try {
    if (requestKey) {
      const previous = await Order.findOne({ customer_id: customerId, request_key: requestKey });
      if (previous) {
        if (previous.dedupe_key !== fp) fail("This submission key was already used for a different order.");
        return res.json(serializeOrder(previous, req.user, true));
      }
    }
    const existing = await Order.findOne({ customer_id: customerId, dedupe_key: fp, status: { $nin: [...W.TERMINAL_STATUSES] } }).select("tracking_id");
    if (existing) fail(`A near-identical active order already exists (${existing.tracking_id}). Duplicate submission blocked.`);
    let order;
    for (let i = 0; i < 5; i++) {
      try {
        order = await Order.create({
          tracking_id: genTrackingId(), customer_id: customerId, customer_name: customerName,
          origin_area: p.origin_area, destination_area: p.destination_area, origin_zone, destination_zone,
          ...fields, ...parcel, price_breakdown: breakdown, total_amount: breakdown.total_amount,
          status: W.CREATED, otp: genOtp(), dedupe_key: fp, request_key: requestKey,
        });
        break;
      } catch (error) {
        if (error.code === 11000 && error.keyPattern?.tracking_id) continue;
        if (error.code === 11000 && error.keyPattern?.request_key) fail("Order already submitted. Refresh your orders.");
        throw error;
      }
    }
    if (!order) fail("Unable to allocate a tracking number. Please retry.", 503);
    const oid = String(order._id);
    await logEvent(oid, req.user, null, W.CREATED, "Order created", { total_amount: breakdown.total_amount, order_type: parcel.order_type });
    const admins = await User.find({ role: "admin", active: { $ne: false } }).select("_id").limit(20).lean();
    await Promise.all([
      pushNotification(customerId, "Order created", `Order ${order.tracking_id} created. Awaiting confirmation.`, oid, "success"),
      ...admins.map((admin) => pushNotification(String(admin._id), "New order awaiting confirmation", `${order.tracking_id} from ${customerName}.`, oid)),
    ]);
    res.status(201).json(serializeOrder(order, req.user, true));
  } finally {
    pendingSubmissions.delete(lockKey);
  }
});

router.get("/", async (req, res) => {
  const { status, zone, agent_id, search } = req.query;
  const limit = Math.max(1, Math.min(500, Number.parseInt(req.query.limit, 10) || 200));
  const q = {};
  if (req.user.role === "customer") q.customer_id = req.user.id;
  if (req.user.role === "agent") q.agent_id = req.user.id;
  if (status) {
    if (!W.ALL_STATUSES.includes(status)) fail("Unknown status", 400);
    q.status = status;
  }
  if (zone) {
    if (typeof zone !== "string" || !Object.hasOwn(ZONES, zone)) fail("Unknown zone", 400);
    q.destination_zone = zone;
  }
  if (agent_id && req.user.role === "admin") {
    if (agent_id !== "unassigned" && !mongoose.isObjectIdOrHexString(agent_id)) fail("Invalid agent ID", 400);
    q.agent_id = agent_id === "unassigned" ? null : agent_id;
  }
  if (search) {
    const term = requiredText(search, "Search", 1, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    q.$or = ["tracking_id", "receiver_name", "customer_name"].map((field) => ({ [field]: { $regex: term, $options: "i" } }));
  }
  const docs = await Order.find(q).select("-otp -dedupe_key -request_key -otp_failed_attempts -otp_failed_at").sort({ created_at: -1 }).limit(limit).lean();
  res.json(docs.map((order) => serializeOrder(order)));
});

router.get("/:id", async (req, res) => currentDetail(req, res));
router.get("/:id/history", async (req, res) => {
  await visibleOrder(req);
  const docs = await StatusHistory.find({ order_id: req.params.id }).sort({ created_at: 1 }).limit(500).lean();
  res.json(docs.map(({ _id, __v, ...event }) => ({ ...event, id: String(_id) })));
});

router.post("/:id/transition", async (req, res) => {
  const order = await visibleOrder(req);
  const { to_status: toStatus, reason, note, otp } = req.body || {};
  if (!W.ALL_STATUSES.includes(toStatus)) fail("Invalid target status", 422);
  if ([W.ASSIGNED, W.RESCHEDULED].includes(toStatus)) fail("Use the assignment or reschedule action for this status.");
  checkTransition(order, toStatus, req.user.role);
  const cleanReason = W.REASON_REQUIRED.has(toStatus) ? reasonText(reason) : reason == null ? null : requiredText(reason, "Reason", 1, 500);
  const cleanNote = note == null ? null : requiredText(note, "Note", 1, 1000);
  const metadata = {};
  const extra = {};
  if (toStatus === W.DELIVERED) {
    const failedRecently = Date.now() - Number(new Date(order.otp_failed_at || 0)) < 10 * 60 * 1000;
    const failures = failedRecently ? order.otp_failed_attempts || 0 : 0;
    if (failures >= 5) fail("Too many incorrect OTP attempts. Try again in 10 minutes.", 429);
    if (typeof otp !== "string" || !/^\d{6}$/.test(otp.trim())) fail("A 6-digit delivery OTP is required", 400);
    if (otp.trim() !== order.otp) {
      await updateOrder(order, { otp_failed_attempts: failures + 1, otp_failed_at: new Date().toISOString() });
      fail("Incorrect OTP. Delivery not confirmed.", 400);
    }
    metadata.otp_verified = true;
    extra.otp_failed_attempts = 0;
    extra.otp_failed_at = null;
  }
  await applyTransition(order, toStatus, req.user, cleanReason, cleanNote, metadata, extra);
  // An admin may unassign an agent; admins can still view the resulting order.
  res.json(detail(await Order.findById(order._id), req.user));
});

router.post("/:id/cancel", async (req, res) => {
  const order = await visibleOrder(req);
  const reason = reasonText(req.body?.reason);
  const target = req.user.role === "customer" && !W.PRE_PICKUP.has(order.status) ? W.CANCELLATION_REQUESTED : W.CANCELLED;
  checkTransition(order, target, req.user.role);
  await applyTransition(order, target, req.user, reason);
  await currentDetail(req, res);
});

router.post("/:id/reschedule", async (req, res) => {
  const order = await visibleOrder(req);
  const { scheduled_date: date, reason } = req.body || {};
  const valid = typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  if (!valid || date < today) fail("Select a valid delivery date today or later.", 422);
  checkTransition(order, W.RESCHEDULED, req.user.role);
  await applyTransition(order, W.RESCHEDULED, req.user, reasonText(reason), null, { scheduled_date: date },
    { scheduled_date: date, reschedule_count: (order.reschedule_count || 0) + 1 });
  await currentDetail(req, res);
});

router.post("/:id/address", requireRoles("customer", "admin"), async (req, res) => {
  const order = await visibleOrder(req);
  const { destination_area: area, delivery_address: address, reason } = req.body || {};
  const deliveryAddress = requiredText(address, "Delivery address", 5, 1000);
  const cleanReason = reasonText(reason);
  if (!W.PRE_PICKUP.has(order.status) && order.status !== W.ADDRESS_EXCEPTION) fail(`Address cannot be changed while the order is ${order.status}`);
  const zone = zoneForArea(area);
  const breakdown = calculatePrice({
    actualWeightKg: order.actual_weight_kg, lengthCm: order.length_cm, widthCm: order.width_cm, heightCm: order.height_cm,
    originZone: order.origin_zone, destinationZone: zone, paymentMode: order.payment_mode, orderType: order.order_type,
  });
  const reassign = order.status === W.ASSIGNED && order.destination_zone !== zone;
  const updates = {
    destination_area: area, destination_zone: zone, delivery_address: deliveryAddress,
    price_breakdown: breakdown, total_amount: breakdown.total_amount, address_corrected: true,
    ...(reassign ? { status: W.PENDING_ASSIGNMENT, agent_id: null, agent_name: null } : {}),
  };
  await updateOrder(order, updates);
  await logEvent(req.params.id, req.user, order.status, updates.status || order.status, cleanReason, {
    event: "ADDRESS_UPDATED", previous_area: order.destination_area, previous_address: order.delivery_address,
    new_area: area, new_total_amount: breakdown.total_amount, reassignment_required: reassign,
  });
  await Promise.all([
    pushNotification(order.customer_id, "Delivery address updated", `Order ${order.tracking_id} address changed to ${area}.`, req.params.id, "warning"),
    ...(order.agent_id ? [pushNotification(order.agent_id, reassign ? "Delivery unassigned" : "Delivery address updated",
      `Order ${order.tracking_id} destination changed to ${area}.`, req.params.id, "warning")] : []),
  ]);
  await currentDetail(req, res);
});

export default router;
