import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password_hash: { type: String, required: true },
  role: { type: String, enum: ["customer", "agent", "admin"], required: true, default: "customer" },
  phone: { type: String, default: null },
  active: { type: Boolean, default: true },

  // agent-only fields
  zone: { type: String, default: null }, // WEST | EAST | NORTH | SOUTH | CENTRAL
  availability: { type: String, enum: ["AVAILABLE", "BUSY", "OFFLINE"], default: "OFFLINE" },
  sim_distance_km: { type: Number, default: null },
  priority: { type: Number, default: null },

  created_at: { type: String, default: () => new Date().toISOString() },
});

userSchema.index({ role: 1, availability: 1, zone: 1 });

export default mongoose.model("User", userSchema);
