// Server-side tariff; quote and order creation share the same calculation.
import { zoneForArea } from "./zones.js";

export const VOLUMETRIC_DIVISOR = 5000;
export const MIN_SHIPPING_CHARGE = 40;
export const INTER_ZONE_SURCHARGE_PCT = 25;
export const COD_FEE = 30;
export const GST_PCT = 18;
export const B2B_DISCOUNT_PCT = 20;
export const WEIGHT_SLABS = [[0.5, 40], [1, 60], [2, 95], [5, 165], [10, 290]];
export const PER_EXTRA_KG_ABOVE_TOP_SLAB = 28;
const round2 = (value) => Math.round(value * 100) / 100;
export const roundUpHalf = (value) => Math.ceil(value * 2 - 1e-9) / 2;

export function badRequest(detail, status = 422) {
  return Object.assign(new Error(detail), { status });
}

export function positiveNumber(value, field, max) {
  if (!["number", "string"].includes(typeof value) || !Number.isFinite(Number(value)) ||
      Number(value) <= 0 || Number(value) > max) {
    throw badRequest(`${field} must be a positive number no greater than ${max}`);
  }
  return Number(value);
}

export function quoteForOrder(input = {}) {
  const origin_zone = zoneForArea(input.origin_area);
  const destination_zone = zoneForArea(input.destination_area);
  const parcel = {
    actual_weight_kg: positiveNumber(input.actual_weight_kg, "Weight (kg)", 10000),
    length_cm: positiveNumber(input.length_cm, "Length (cm)", 1000),
    width_cm: positiveNumber(input.width_cm, "Width (cm)", 1000),
    height_cm: positiveNumber(input.height_cm, "Height (cm)", 1000),
    payment_mode: input.payment_mode ?? "PREPAID",
    order_type: input.order_type ?? "B2C",
  };
  if (!["PREPAID", "COD"].includes(parcel.payment_mode)) throw badRequest("Invalid payment mode");
  if (!["B2B", "B2C"].includes(parcel.order_type)) throw badRequest("Invalid order type");
  const breakdown = calculatePrice({
    actualWeightKg: parcel.actual_weight_kg, lengthCm: parcel.length_cm,
    widthCm: parcel.width_cm, heightCm: parcel.height_cm,
    originZone: origin_zone, destinationZone: destination_zone,
    paymentMode: parcel.payment_mode, orderType: parcel.order_type,
  });
  return { origin_zone, destination_zone, breakdown, parcel };
}

export function calculatePrice({ actualWeightKg, lengthCm, widthCm, heightCm, originZone, destinationZone, paymentMode, orderType }) {
  const volumetric = lengthCm * widthCm * heightCm / VOLUMETRIC_DIVISOR;
  const chargeable = Math.max(0.5, roundUpHalf(Math.max(actualWeightKg, volumetric)));
  const slab = WEIGHT_SLABS.find(([upper]) => chargeable <= upper);
  const [top, topCharge] = WEIGHT_SLABS.at(-1);
  const extra = Math.ceil(chargeable - top);
  const baseCharge = slab ? slab[1] : topCharge + extra * PER_EXTRA_KG_ABOVE_TOP_SLAB;
  const slabLabel = slab ? `Up to ${slab[0]} kg` : `Above ${top} kg (+${extra} kg x Rs.${PER_EXTRA_KG_ABOVE_TOP_SLAB})`;
  const original = Math.max(baseCharge, MIN_SHIPPING_CHARGE);
  const b2b = orderType === "B2B";
  const discount = b2b ? round2(original * B2B_DISCOUNT_PCT / 100) : 0;
  const shipping = round2(original - discount);
  const interZone = originZone !== destinationZone;
  const surcharge = interZone ? round2(shipping * INTER_ZONE_SURCHARGE_PCT / 100) : 0;
  const cod = paymentMode === "COD" ? COD_FEE : 0;
  const taxable = round2(shipping + surcharge + cod);
  const gst = round2(taxable * GST_PCT / 100);
  return {
    actual_weight_kg: round2(actualWeightKg), volumetric_weight_kg: round2(volumetric),
    chargeable_weight_kg: chargeable, volumetric_divisor: VOLUMETRIC_DIVISOR,
    slab_label: slabLabel, slab_charge: baseCharge, minimum_charge_applied: baseCharge < MIN_SHIPPING_CHARGE,
    order_type: b2b ? "B2B" : "B2C", original_shipping_charge: original,
    b2b_discount_pct: b2b ? B2B_DISCOUNT_PCT : 0, b2b_discount: discount, shipping_charge: shipping,
    inter_zone: interZone, inter_zone_surcharge_pct: interZone ? INTER_ZONE_SURCHARGE_PCT : 0,
    inter_zone_surcharge: surcharge, cod_fee: cod, taxable_amount: taxable,
    gst_pct: GST_PCT, gst_amount: gst, total_amount: Math.round(taxable + gst), currency: "INR",
  };
}
