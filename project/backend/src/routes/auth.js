import express from "express";
import User from "../models/User.js";
import LoginAttempt from "../models/LoginAttempt.js";
import { hashPassword, verifyPassword } from "../lib/password.js";
import { createAccessToken } from "../lib/jwt.js";
import { getCurrentUser } from "../middleware/auth.js";

const router = express.Router();

const MAX_FAILED = 5;
const LOCK_MINUTES = 15;

function setCookie(res, token) {
  res.cookie("access_token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    maxAge: 43200 * 1000,
    path: "/",
  });
}

function publicUser(user) {
  return {
    id: String(user._id || user.id),
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone ?? null,
    zone: user.zone ?? null,
    availability: user.availability ?? null,
  };
}

router.post("/register", async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body || {};
    if (!name || name.length < 2) return res.status(422).json({ detail: "Name must be at least 2 characters" });
    if (!email) return res.status(422).json({ detail: "Email is required" });
    if (!password || password.length < 6) return res.status(422).json({ detail: "Password must be at least 6 characters" });

    const normalizedEmail = email.toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) return res.status(400).json({ detail: "An account with this email already exists" });

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password_hash: hashPassword(password),
      role: "customer",
      phone: phone || null,
      active: true,
    });

    const token = createAccessToken(String(user._id), normalizedEmail, "customer");
    setCookie(res, token);
    res.status(201).json({ user: publicUser(user), access_token: token });
  } catch (err) {
    next(err);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(422).json({ detail: "Email and password are required" });

    const normalizedEmail = email.toLowerCase().trim();
    const ip = req.ip || "unknown";
    const identifier = `${ip}:${normalizedEmail}`;

    const attempt = await LoginAttempt.findOne({ identifier });
    if (attempt && attempt.count >= MAX_FAILED) {
      const lockedUntil = new Date(new Date(attempt.last_at).getTime() + LOCK_MINUTES * 60000);
      if (lockedUntil > new Date()) {
        return res.status(429).json({ detail: "Too many failed attempts. Try again in a few minutes." });
      }
      await LoginAttempt.deleteOne({ identifier });
    }

    const user = await User.findOne({ email: normalizedEmail });
    if (!user || !verifyPassword(password, user.password_hash || "")) {
      await LoginAttempt.updateOne(
        { identifier },
        { $inc: { count: 1 }, $set: { last_at: new Date().toISOString() } },
        { upsert: true }
      );
      return res.status(401).json({ detail: "Invalid email or password" });
    }
    if (!user.active) return res.status(403).json({ detail: "This account has been deactivated" });

    await LoginAttempt.deleteOne({ identifier });
    const token = createAccessToken(String(user._id), normalizedEmail, user.role);
    setCookie(res, token);
    res.json({ user: publicUser(user), access_token: token });
  } catch (err) {
    next(err);
  }
});

router.get("/me", getCurrentUser, (req, res) => {
  res.json(publicUser(req.user));
});

router.post("/logout", (req, res) => {
  res.clearCookie("access_token", { path: "/" });
  res.json({ ok: true });
});

export default router;
