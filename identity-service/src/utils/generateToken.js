import jwt from "jsonwebtoken";
import crypto from "crypto";
import { RefreshToken } from "../models/RefreshToken.js";

export const generateTokens = async (user) => {
  // Access Token (short-lived, JWT)
  const accessToken = jwt.sign(
    { userId: user._id, username: user.username },
    process.env.JWT_SECRET,
    { expiresIn: "60m" }
  );

  // Refresh Token (random string, 7 days)
  const refreshToken = crypto.randomBytes(40).toString("hex");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days from now

  await RefreshToken.create({
    user: user._id,
    token: refreshToken,
    expiresAt,
    revoked: false, // optional but good practice
  });

  return { accessToken, refreshToken };
};
