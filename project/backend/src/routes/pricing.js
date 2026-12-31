import express from "express";
import { getCurrentUser } from "../middleware/auth.js";
import { quoteForOrder } from "../lib/pricing.js";

const router = express.Router();
router.post("/quote", getCurrentUser, (req, res) => {
  const { origin_zone, destination_zone, breakdown } = quoteForOrder(req.body);
  res.json({ origin_zone, destination_zone, breakdown });
});
export default router;
