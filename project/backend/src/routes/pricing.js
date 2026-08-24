import express from "express";

import { getCurrentUser } from "../middleware/auth.js";
import { zoneForArea } from "../lib/zones.js";
import { calculatePrice } from "../lib/pricing.js";

const router = express.Router();

router.post("/quote", getCurrentUser, (req, res) => {
  const {
    origin_area,
    destination_area,
    actual_weight_kg,
    length_cm,
    width_cm,
    height_cm,
    payment_mode,
    order_type,
  } = req.body || {};

  // Temporary debug log:
  // This tells us exactly what the frontend sends.
  console.log(
    "[QUOTE]",
    "order_type:",
    order_type,
    "weight:",
    actual_weight_kg,
    "payment:",
    payment_mode
  );

  // -----------------------------------------------------
  // VALIDATION
  // -----------------------------------------------------

  if (!origin_area || !destination_area) {
    return res.status(400).json({
      detail:
        "origin_area and destination_area are required",
    });
  }

  if (
    actual_weight_kg === undefined ||
    actual_weight_kg === null ||
    Number(actual_weight_kg) <= 0 ||
    length_cm === undefined ||
    length_cm === null ||
    Number(length_cm) <= 0 ||
    width_cm === undefined ||
    width_cm === null ||
    Number(width_cm) <= 0 ||
    height_cm === undefined ||
    height_cm === null ||
    Number(height_cm) <= 0
  ) {
    return res.status(422).json({
      detail:
        "Weight and all three dimensions are required and must be greater than 0",
    });
  }

  // -----------------------------------------------------
  // FIND ZONES
  // -----------------------------------------------------

  let oz;
  let dz;

  try {
    oz = zoneForArea(origin_area);
    dz = zoneForArea(destination_area);
  } catch (e) {
    return res.status(400).json({
      detail: e.message,
    });
  }

  // -----------------------------------------------------
  // NORMALIZE ORDER TYPE
  // -----------------------------------------------------

  const normalizedOrderType =
    order_type === "B2B"
      ? "B2B"
      : "B2C";

  // -----------------------------------------------------
  // NORMALIZE PAYMENT MODE
  // -----------------------------------------------------

  const normalizedPaymentMode =
    payment_mode === "COD"
      ? "COD"
      : "PREPAID";

  // -----------------------------------------------------
  // CALCULATE PRICE
  // -----------------------------------------------------

  const breakdown = calculatePrice({
    actualWeightKg:
      Number(actual_weight_kg),

    lengthCm:
      Number(length_cm),

    widthCm:
      Number(width_cm),

    heightCm:
      Number(height_cm),

    originZone:
      oz,

    destinationZone:
      dz,

    paymentMode:
      normalizedPaymentMode,

    orderType:
      normalizedOrderType,
  });

  // Another temporary debug log.
  console.log(
    "[QUOTE RESULT]",
    "order_type:",
    breakdown.order_type,
    "shipping:",
    breakdown.shipping_charge,
    "discount:",
    breakdown.b2b_discount,
    "total:",
    breakdown.total_amount
  );

  // -----------------------------------------------------
  // RESPONSE
  // -----------------------------------------------------

  return res.json({
    origin_zone: oz,
    destination_zone: dz,
    breakdown,
  });
});

export default router;