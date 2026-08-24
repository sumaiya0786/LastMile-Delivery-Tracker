import mongoose from "mongoose";

const assignmentSchema = new mongoose.Schema({
  order_id: { type: String, required: true },
  agent_id: { type: String, required: true },
  agent_name: { type: String, required: true },
  assigned_by: { type: String, default: null },
  assigned_by_role: { type: String, default: null },
  manual: { type: Boolean, default: false },
  reason: { type: String, default: null },
  created_at: { type: String, default: () => new Date().toISOString() },
});

assignmentSchema.index({ order_id: 1, created_at: -1 });

export default mongoose.model("Assignment", assignmentSchema);
