import mongoose from "mongoose";

const statusHistorySchema = new mongoose.Schema({
  order_id: { type: String, required: true },
  actor_id: { type: String, default: null },
  actor_name: { type: String, default: null },
  actor_role: { type: String, default: null },
  from_status: { type: String, default: null },
  to_status: { type: String, required: true },
  reason: { type: String, default: null },
  metadata: { type: Object, default: {} },
  created_at: { type: String, default: () => new Date().toISOString() },
});

statusHistorySchema.index({ order_id: 1, created_at: 1 });

export default mongoose.model("StatusHistory", statusHistorySchema);
