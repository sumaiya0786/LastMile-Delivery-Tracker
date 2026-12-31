import mongoose from "mongoose";
import { verifyAccessToken } from "../lib/jwt.js";
import User from "../models/User.js";

export async function getCurrentUser(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : req.cookies?.access_token;
    if (!token) return res.status(401).json({ detail: "Not authenticated" });

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch (e) {
      if (e.name === "TokenExpiredError") {
        return res.status(401).json({ detail: "Session expired, please log in again" });
      }
      return res.status(401).json({ detail: "Invalid token" });
    }
    if (payload.type !== "access") return res.status(401).json({ detail: "Invalid token type" });

    if (!mongoose.isObjectIdOrHexString(payload.sub)) return res.status(401).json({ detail: "Invalid token" });
    const user = await User.findById(payload.sub).select("-password_hash").lean();
    if (!user) return res.status(401).json({ detail: "User not found" });

    if (user.active === false) return res.status(403).json({ detail: "This account has been deactivated" });
    req.user = { ...user, id: String(user._id) };
    delete req.user.password_hash;
    delete req.user._id;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ detail: "You do not have access to this resource" });
    }
    next();
  };
}
