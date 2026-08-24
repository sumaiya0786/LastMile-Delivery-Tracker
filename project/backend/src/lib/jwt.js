import jwt from "jsonwebtoken";

const ALGORITHM = "HS256";

function secret() {
  if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is not set");
  return process.env.JWT_SECRET;
}

export function createAccessToken(userId, email, role) {
  return jwt.sign({ sub: userId, email, role, type: "access" }, secret(), {
    algorithm: ALGORITHM,
    expiresIn: "12h",
  });
}

export function verifyAccessToken(token) {
  return jwt.verify(token, secret(), { algorithms: [ALGORITHM] });
}
