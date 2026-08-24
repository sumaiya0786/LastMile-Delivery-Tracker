import { verifyAccessToken } from "../lib/jwt.js";
import User from "../models/User.js";

export async function getCurrentUser(req, res, next) {
  try {
    let token = req.cookies?.access_token;
    if (!token) {
      const header = req.headers.authorization || "";
      if (header.startsWith("Bearer ")) token = header.slice(7);
    }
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

    const user = await User.findById(payload.sub).lean();
    if (!user) return res.status(401).json({ detail: "User not found" });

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
