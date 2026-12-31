import mongoose from "mongoose";

const orderSchema = new mongoose.Schema({

  tracking_id: {
    type: String,
    required: true,
    unique: true,
  },

  customer_id: {
    type: String,
    required: true,
  },

  customer_name: {
    type: String,
    required: true,
  },

  origin_area: {
    type: String,
    required: true,
  },

  origin_zone: {
    type: String,
    required: true,
  },

  destination_area: {
    type: String,
    required: true,
  },

  destination_zone: {
    type: String,
    required: true,
  },

  pickup_address: {
    type: String,
    required: true,
  },

  delivery_address: {
    type: String,
    required: true,
  },

  receiver_name: {
    type: String,
    required: true,
  },

  receiver_phone: {
    type: String,
    required: true,
  },

  package_description: {
    type: String,
    required: true,
  },

  actual_weight_kg: {
    type: Number,
    required: true,
  },

  length_cm: {
    type: Number,
    required: true,
  },

  width_cm: {
    type: Number,
    required: true,
  },

  height_cm: {
    type: Number,
    required: true,
  },

  payment_mode: {
    type: String,
    enum: ["PREPAID", "COD"],
    required: true,
  },

  // B2B / B2C order type
  order_type: {
    type: String,
    enum: ["B2B", "B2C"],
    default: "B2C",
    required: true,
  },

  price_breakdown: {
    type: Object,
    required: true,
  },

  total_amount: {
    type: Number,
    required: true,
  },

  status: {
    type: String,
    required: true,
    default: "CREATED",
  },

  agent_id: {
    type: String,
    default: null,
  },

  agent_name: {
    type: String,
    default: null,
  },

  attempt_count: {
    type: Number,
    default: 0,
  },

  reschedule_count: {
    type: Number,
    default: 0,
  },

  needs_admin_review: {
    type: Boolean,
    default: false,
  },

  address_corrected: {
    type: Boolean,
    default: false,
  },

  scheduled_date: {
    type: String,
    default: null,
  },

  otp: {
    type: String,
    required: true,
  },

  request_key: { type: String, unique: true, sparse: true },
  otp_failed_attempts: { type: Number, default: 0 },
  otp_failed_at: { type: String, default: null },

  dedupe_key: {
    type: String,
    required: true,
  },

  seeded: {
    type: Boolean,
    default: false,
  },

  created_at: {
    type: String,
    default: () =>
      new Date().toISOString(),
  },

  updated_at: {
    type: String,
    default: () =>
      new Date().toISOString(),
  },

  delivered_at: {
    type: String,
    default: null,
  },

});

orderSchema.index({
  customer_id: 1,
  created_at: -1,
});

orderSchema.index({
  agent_id: 1,
  status: 1,
});

orderSchema.index({
  status: 1,
  destination_zone: 1,
});

orderSchema.index({
  dedupe_key: 1,
});

export default mongoose.model(
  "Order",
  orderSchema
);