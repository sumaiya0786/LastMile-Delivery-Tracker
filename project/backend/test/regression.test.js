import test from "node:test";
import assert from "node:assert/strict";
import { quoteForOrder, calculatePrice } from "../src/lib/pricing.js";
import { zoneForArea } from "../src/lib/zones.js";
import * as W from "../src/lib/workflow.js";
import { genOtp, genTrackingId, serializeOrder, updateOrder } from "../src/lib/services.js";
import Order from "../src/models/Order.js";

const parcel = { origin_area: "Satellite", destination_area: "Vastrapur", actual_weight_kg: 0.5, length_cm: 10, width_cm: 10, height_cm: 10, order_type: "B2C", payment_mode: "PREPAID" };
test("same-zone base rate and GST", () => {
  assert.equal(quoteForOrder(parcel).breakdown.total_amount, 47);
});
test("B2B + inter-zone + COD uses discounted shipping", () => {
  const result = quoteForOrder({ ...parcel, destination_area: "Maninagar", order_type: "B2B", payment_mode: "COD" }).breakdown;
  assert.equal(result.shipping_charge, 32);
  assert.equal(result.inter_zone_surcharge, 8);
  assert.equal(result.taxable_amount, 70);
  assert.equal(result.total_amount, 83);
});
test("fractional volumetric weight above slab boundary rounds upward", () => {
  const result = quoteForOrder({ ...parcel, height_cm: 25.05 }).breakdown;
  assert.equal(result.volumetric_weight_kg, 0.5);
  assert.equal(result.chargeable_weight_kg, 1);
  assert.equal(result.slab_charge, 60);
});
test("extra weight rule", () => assert.equal(quoteForOrder({ ...parcel, actual_weight_kg: 10.5 }).breakdown.slab_charge, 318));
test("invalid parcel values and enums are rejected", () => {
  for (const value of [0, -1, "NaN", Infinity, true, {}, [], 10001]) assert.throws(() => quoteForOrder({ ...parcel, actual_weight_kg: value }));
  assert.throws(() => quoteForOrder({ ...parcel, order_type: "unknown" }));
  assert.throws(() => quoteForOrder({ ...parcel, payment_mode: "unknown" }));
});
test("service area lookup rejects prototype names", () => {
  assert.equal(zoneForArea("Satellite"), "WEST");
  assert.throws(() => zoneForArea("toString"));
  assert.throws(() => zoneForArea(["Satellite"]));
});
test("valid workflow is role-specific", () => {
  assert.equal(W.validateTransition({ status: W.ASSIGNED }, W.PICKED_UP, "agent"), null);
  assert.ok(W.validateTransition({ status: W.ASSIGNED }, W.PICKED_UP, "customer"));
  assert.ok(W.validateTransition({ status: W.CREATED }, W.DELIVERED, "agent"));
});
test("failed attempts and address correction gate actions", () => {
  assert.ok(!W.availableTransitions({ status: W.FAILED_ATTEMPT, attempt_count: 2 }, "customer").includes(W.RESCHEDULED));
  assert.ok(W.availableTransitions({ status: W.FAILED_ATTEMPT, attempt_count: 2 }, "admin").includes(W.RESCHEDULED));
  assert.ok(!W.availableTransitions({ status: W.ADDRESS_EXCEPTION }, "agent").includes(W.OUT_FOR_DELIVERY));
  assert.ok(W.availableTransitions({ status: W.ADDRESS_EXCEPTION, address_corrected: true }, "agent").includes(W.OUT_FOR_DELIVERY));
});
test("OTP and idempotency metadata are private", () => {
  const order = { _id: "o", customer_id: "c", status: W.OUT_FOR_DELIVERY, otp: "123456", dedupe_key: "private", request_key: "private", otp_failed_attempts: 1 };
  assert.equal(serializeOrder(order, { id: "c", role: "customer" }, true).otp, "123456");
  for (const role of ["agent", "admin"]) assert.equal(serializeOrder(order, { id: "c", role }, true).otp, undefined);
  assert.equal(serializeOrder(order, { id: "other", role: "customer" }, true).otp, undefined);
  assert.equal(serializeOrder(order, { id: "c", role: "customer" }).otp, undefined);
  assert.equal(serializeOrder({ ...order, status: W.DELIVERED }, { id: "c", role: "customer" }, true).otp, undefined);
  assert.equal(serializeOrder(order).dedupe_key, undefined);
  assert.equal(serializeOrder(order).request_key, undefined);
});
test("tracking IDs and OTPs retain the expected format", () => {
  assert.match(genTrackingId(), /^LM\d{8}$/);
  assert.match(genOtp(), /^\d{6}$/);
});
test("stale order writes are rejected instead of overwriting newer status", async (t) => {
  const mock = t.mock.method(Order, "updateOne", async () => ({ matchedCount: 0 }));
  await assert.rejects(() => updateOrder({ _id: "id", status: W.ASSIGNED, agent_id: "a", updated_at: "2026-01-01T00:00:00.000Z" }, { status: W.PICKED_UP }), { status: 409 });
  assert.equal(mock.mock.calls[0].arguments[0].status, W.ASSIGNED);
});
