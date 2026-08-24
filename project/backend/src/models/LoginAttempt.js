import mongoose from "mongoose";

const loginAttemptSchema = new mongoose.Schema({
  identifier: { type: String, required: true, index: true },
  count: { type: Number, default: 0 },
  last_at: { type: String, default: () => new Date().toISOString() },
});

export default mongoose.model("LoginAttempt", loginAttemptSchema);
