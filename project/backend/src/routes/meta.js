import express from "express";
import Notification from "../models/Notification.js";
import { getCurrentUser } from "../middleware/auth.js";
import { ZONES, AREA_ZONE, ADJACENT_ZONES } from "../lib/zones.js";
import * as W from "../lib/workflow.js";
import {
  VOLUMETRIC_DIVISOR,
  MIN_SHIPPING_CHARGE,
  INTER_ZONE_SURCHARGE_PCT,
  COD_FEE,
  GST_PCT,
  WEIGHT_SLABS,
  PER_EXTRA_KG_ABOVE_TOP_SLAB,
} from "../lib/pricing.js";

const router = express.Router();

router.get("/config", (req, res) => {
  res.json({
    zones: Object.entries(ZONES).map(([code, name]) => ({ code, name })),
    areas: Object.entries(AREA_ZONE).map(([area, zone]) => ({ area, zone })),
    adjacent_zones: ADJACENT_ZONES,
    statuses: W.ALL_STATUSES,
    transitions: W.TRANSITIONS,
    max_attempts: W.MAX_ATTEMPTS,
    rate_card: {
      volumetric_divisor: VOLUMETRIC_DIVISOR,
      min_shipping_charge: MIN_SHIPPING_CHARGE,
      inter_zone_surcharge_pct: INTER_ZONE_SURCHARGE_PCT,
      cod_fee: COD_FEE,
      gst_pct: GST_PCT,
      slabs: WEIGHT_SLABS.map(([upTo, charge]) => ({ up_to_kg: upTo, charge })),
      per_extra_kg_above_top_slab: PER_EXTRA_KG_ABOVE_TOP_SLAB,
    },
  });
});

router.get("/notifications", getCurrentUser, async (req, res, next) => {
  try {
    const docs = await Notification.find({ user_id: req.user.id }).sort({ created_at: -1 }).limit(60).lean();
    res.json(docs.map((d) => ({ ...d, id: String(d._id), _id: undefined })));
  } catch (err) {
    next(err);
  }
});

router.post("/notifications/read", getCurrentUser, async (req, res, next) => {
  try {
    await Notification.updateMany({ user_id: req.user.id, read: false }, { $set: { read: true } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
