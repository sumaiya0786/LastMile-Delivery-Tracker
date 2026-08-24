/**
 * Idempotent demo seed: admin, customers, agents, zones and orders across states.
 */
import User from "../models/User.js";
import Order from "../models/Order.js";
import { hashPassword, verifyPassword } from "./password.js";
import { calculatePrice } from "./pricing.js";
import { genOtp, genTrackingId, logEvent } from "./services.js";
import { zoneForArea } from "./zones.js";
import * as W from "./workflow.js";

const AGENTS = [
  { name: "Rakesh Patel", email: "agent.west@lastmile.dev", zone: "WEST", sim_distance_km: 3.2, priority: 1, availability: "AVAILABLE", phone: "9825000001" },
  { name: "Meera Shah", email: "agent.east@lastmile.dev", zone: "EAST", sim_distance_km: 4.8, priority: 2, availability: "AVAILABLE", phone: "9825000002" },
  { name: "Imran Qureshi", email: "agent.central@lastmile.dev", zone: "CENTRAL", sim_distance_km: 2.1, priority: 1, availability: "AVAILABLE", phone: "9825000003" },
  { name: "Nisha Joshi", email: "agent.north@lastmile.dev", zone: "NORTH", sim_distance_km: 6.4, priority: 3, availability: "OFFLINE", phone: "9825000004" },
];

const CUSTOMERS = [
  { name: "Aarav Mehta", email: "customer@lastmile.dev", phone: "9900000001" },
  { name: "Priya Desai", email: "customer2@lastmile.dev", phone: "9900000002" },
];

// [originArea, destArea, weightKg, L, W, H, paymentMode, description, status, agentZone]
const ORDER_SEEDS = [
  ["Satellite", "Maninagar", 2.0, 30, 20, 15, "COD", "Documents box", W.CREATED, null],
  ["Vastrapur", "Naroda", 0.4, 20, 15, 10, "PREPAID", "Mobile accessories", W.CONFIRMED, null],
  ["Navrangpura", "Thaltej", 5.5, 40, 30, 25, "COD", "Kitchen appliance", W.ASSIGNED, "CENTRAL"],
  ["Paldi", "Nikol", 1.2, 25, 20, 12, "PREPAID", "Books bundle", W.PICKED_UP, "EAST"],
  ["Bodakdev", "Prahlad Nagar", 3.0, 35, 25, 20, "PREPAID", "Apparel carton", W.IN_TRANSIT, "WEST"],
  ["Kalupur", "Vatva", 8.0, 50, 40, 30, "COD", "Machine spares", W.OUT_FOR_DELIVERY, "CENTRAL"],
  ["Gota", "Isanpur", 0.8, 22, 18, 10, "PREPAID", "Cosmetics", W.DELIVERED, "WEST"],
  ["Motera", "Ghodasar", 12.0, 60, 45, 40, "COD", "Furniture part", W.FAILED_ATTEMPT, "CENTRAL"],
  ["Sabarmati", "Odhav", 2.5, 30, 25, 20, "PREPAID", "Electronics", W.DAMAGED, "EAST"],
  ["SG Highway", "Lal Darwaja", 1.0, 24, 18, 14, "COD", "Pharma kit", W.PENDING_ASSIGNMENT, null],
  ["Ellis Bridge", "Chandkheda", 4.0, 38, 28, 22, "PREPAID", "Sports gear", W.ADDRESS_EXCEPTION, "CENTRAL"],
];

const SYSTEM_ACTOR = { id: "system", name: "Seed System", role: "admin" };

async function ensureUser(email, name, role, password, extra = {}) {
  const existing = await User.findOne({ email });
  if (existing) {
    if (!verifyPassword(password, existing.password_hash || "")) {
      await User.updateOne({ _id: existing._id }, { $set: { password_hash: hashPassword(password) } });
    }
    return existing;
  }
  return User.create({ name, email, password_hash: hashPassword(password), role, active: true, ...extra });
}

export async function seed() {
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  const demoPassword = process.env.DEMO_PASSWORD;
  if (!adminEmail || !adminPassword || !demoPassword) {
    throw new Error("ADMIN_EMAIL, ADMIN_PASSWORD, and DEMO_PASSWORD must be set in .env");
  }

  await ensureUser(adminEmail, "Ops Admin", "admin", adminPassword, { phone: "9800000000" });

  const agents = [];
  for (const a of AGENTS) {
    agents.push(
      await ensureUser(a.email, a.name, "agent", demoPassword, {
        zone: a.zone, sim_distance_km: a.sim_distance_km, priority: a.priority, availability: a.availability, phone: a.phone,
      })
    );
  }
  const customers = [];
  for (const c of CUSTOMERS) {
    customers.push(await ensureUser(c.email, c.name, "customer", demoPassword, { phone: c.phone }));
  }

  const alreadySeeded = await Order.countDocuments({ seeded: true });
  if (alreadySeeded > 0) return;

  const agentByZone = Object.fromEntries(agents.map((a) => [a.zone, a]));

  for (let i = 0; i < ORDER_SEEDS.length; i++) {
    const [oa, da, wt, l, w, h, pm, desc, status, agentZone] = ORDER_SEEDS[i];
    const cust = customers[i % customers.length];
    const oz = zoneForArea(oa);
    const dz = zoneForArea(da);
    const breakdown = calculatePrice({ actualWeightKg: wt, lengthCm: l, widthCm: w, heightCm: h, originZone: oz, destinationZone: dz, paymentMode: pm });
    const agent = agentZone ? agentByZone[agentZone] : null;

    const doc = await Order.create({
      tracking_id: genTrackingId(),
      customer_id: String(cust._id),
      customer_name: cust.name,
      origin_area: oa, origin_zone: oz, destination_area: da, destination_zone: dz,
      pickup_address: `12, Sunrise Complex, ${oa}, Ahmedabad`,
      delivery_address: `401, Shivalik Heights, ${da}, Ahmedabad`,
      receiver_name: "Hiral Trivedi", receiver_phone: "9911002200",
      package_description: desc, actual_weight_kg: wt, length_cm: l, width_cm: w, height_cm: h,
      payment_mode: pm, price_breakdown: breakdown, total_amount: breakdown.total_amount,
      status,
      agent_id: agent ? String(agent._id) : null,
      agent_name: agent ? agent.name : null,
      attempt_count: status === W.FAILED_ATTEMPT ? 1 : 0,
      reschedule_count: 0,
      needs_admin_review: [W.DAMAGED, W.LOST, W.ADDRESS_EXCEPTION].includes(status),
      address_corrected: false, scheduled_date: null, otp: genOtp(),
      dedupe_key: `seed-${i}`, seeded: true,
      delivered_at: status === W.DELIVERED ? new Date().toISOString() : null,
    });

    const oid = String(doc._id);
    await logEvent(oid, SYSTEM_ACTOR, null, W.CREATED, "Seeded demo order", { total_amount: breakdown.total_amount });
    if (status !== W.CREATED) {
      await logEvent(oid, SYSTEM_ACTOR, W.CREATED, status, "Seeded to demo state", { agent_name: doc.agent_name });
    }
  }
}
