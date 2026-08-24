import Order from "../models/Order.js";
import User from "../models/User.js";
import StatusHistory from "../models/StatusHistory.js";
import Assignment from "../models/Assignment.js";
import Notification from "../models/Notification.js";
import { ADJACENT_ZONES } from "./zones.js";
import * as W from "./workflow.js";

const nowIso = () => new Date().toISOString();

export function genOtp() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function genTrackingId() {
  let digits = "";
  for (let i = 0; i < 8; i++) digits += Math.floor(Math.random() * 10);
  return "LM" + digits;
}

export async function pushNotification(userId, title, body, orderId = null, level = "info") {
  await Notification.create({ user_id: userId, title, body, order_id: orderId, level, read: false });
}

export async function logEvent(orderId, actor, fromStatus, toStatus, reason = null, metadata = {}) {
  await StatusHistory.create({
    order_id: orderId,
    actor_id: actor.id ?? null,
    actor_name: actor.name ?? null,
    actor_role: actor.role ?? null,
    from_status: fromStatus,
    to_status: toStatus,
    reason,
    metadata: metadata || {},
  });
}

/**
 * "Nearest available agent": look for an available agent in the destination
 * zone first, then fall back to adjacent zones. Among candidates, sort by
 * simulated distance then priority (dev/demo stand-in for live GPS pings).
 */
export async function findAgentForZone(destinationZone) {
  const zoneGroups = [[destinationZone], ADJACENT_ZONES[destinationZone] || []];
  for (const zones of zoneGroups) {
    if (!zones.length) continue;
    const agents = await User.find({ role: "agent", active: true, availability: "AVAILABLE", zone: { $in: zones } }).lean();
    if (agents.length) {
      agents.sort((a, b) => {
        const da = a.sim_distance_km ?? 99, db_ = b.sim_distance_km ?? 99;
        if (da !== db_) return da - db_;
        return (a.priority ?? 99) - (b.priority ?? 99);
      });
      return agents[0];
    }
  }
  return null;
}

// Returns { status, agent }
export async function assignOrder(order, actor, agentDoc = null, reason = null) {
  const orderId = String(order._id);
  const agent = agentDoc || (await findAgentForZone(order.destination_zone));

  if (!agent) {
    await Order.updateOne(
      { _id: order._id },
      { $set: { status: W.PENDING_ASSIGNMENT, agent_id: null, agent_name: null, updated_at: nowIso() } }
    );
    await logEvent(orderId, actor, order.status, W.PENDING_ASSIGNMENT, reason || "No eligible agent available in destination or adjacent zones");
    await pushNotification(order.customer_id, "Awaiting agent assignment", `Order ${order.tracking_id} is pending assignment.`, orderId, "warning");
    return { status: W.PENDING_ASSIGNMENT, agent: null };
  }

  const agentId = String(agent._id);
  await Order.updateOne(
    { _id: order._id },
    { $set: { status: W.ASSIGNED, agent_id: agentId, agent_name: agent.name, updated_at: nowIso() } }
  );
  await Assignment.create({
    order_id: orderId,
    agent_id: agentId,
    agent_name: agent.name,
    assigned_by: actor.id ?? null,
    assigned_by_role: actor.role ?? null,
    manual: !!agentDoc,
    reason,
  });
  await logEvent(orderId, actor, order.status, W.ASSIGNED, reason, {
    agent_id: agentId,
    agent_name: agent.name,
    sim_distance_km: agent.sim_distance_km,
    mode: agentDoc ? "manual" : "auto",
  });
  await pushNotification(agentId, "New delivery assigned", `Order ${order.tracking_id} to ${order.destination_area}.`, orderId);
  await pushNotification(order.customer_id, "Agent assigned", `${agent.name} will deliver order ${order.tracking_id}.`, orderId, "success");
  return { status: W.ASSIGNED, agent };
}

export async function applyTransition(order, toStatus, actor, reason, note = null, metadata = {}) {
  const orderId = String(order._id);
  const updates = { status: toStatus, updated_at: nowIso() };
  const meta = { ...metadata };
  if (note) meta.note = note;

  if (toStatus === W.FAILED_ATTEMPT) {
    updates.attempt_count = (order.attempt_count || 0) + 1;
    meta.attempt_count = updates.attempt_count;
    if (updates.attempt_count >= W.MAX_ATTEMPTS) updates.needs_admin_review = true;
  }
  if (toStatus === W.DELIVERED) {
    updates.delivered_at = nowIso();
    updates.needs_admin_review = false;
  }
  if (W.FROZEN_STATUSES.has(toStatus)) updates.needs_admin_review = true;
  if ([W.RETURNED, W.CANCELLED, W.DELIVERED].includes(toStatus)) updates.needs_admin_review = false;
  if (toStatus === W.RESCHEDULED) updates.address_corrected = false;
  if (toStatus === W.OUT_FOR_DELIVERY) updates.address_corrected = false;
  if (toStatus === W.PENDING_ASSIGNMENT) {
    updates.agent_id = null;
    updates.agent_name = null;
  }

  await Order.updateOne({ _id: order._id }, { $set: updates });
  await logEvent(orderId, actor, order.status, toStatus, reason, meta);

  const level = [W.DAMAGED, W.LOST, W.FAILED_ATTEMPT, W.ADDRESS_EXCEPTION].includes(toStatus) ? "error" : "info";
  const prettyStatus = toStatus.replace(/_/g, " ");
  await pushNotification(
    order.customer_id,
    `Order ${prettyStatus.replace(/\w\S*/g, (t) => t[0].toUpperCase() + t.slice(1).toLowerCase())}`,
    `Order ${order.tracking_id} is now ${prettyStatus.toLowerCase()}.` + (reason ? ` Reason: ${reason}` : ""),
    orderId,
    level
  );
  if (order.agent_id && order.agent_id !== actor.id) {
    await pushNotification(order.agent_id, `Order updated: ${toStatus}`, `Order ${order.tracking_id} moved to ${toStatus}.`, orderId, level);
  }
  return updates;
}
