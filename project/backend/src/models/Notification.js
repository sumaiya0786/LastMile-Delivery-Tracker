import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema({
  user_id: { type: String, required: true },
  title: { type: String, required: true },
  body: { type: String, required: true },
  order_id: { type: String, default: null },
  level: { type: String, default: "info" },
  read: { type: Boolean, default: false },
  created_at: { type: String, default: () => new Date().toISOString() },
});

notificationSchema.index({ user_id: 1, created_at: -1 });

export default mongoose.model("Notification", notificationSchema);
