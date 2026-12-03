import jwt from "jsonwebtoken";

// 只放 JWT 相關，讓 proxy 與 API 共用（不碰資料庫）
export const COOKIE = "ebiyori_token";

const secret = () => {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 16) throw new Error("JWT_SECRET 未設定或太短，請在 .env.local 設定");
  return s;
};

const expiresIn = (process.env.JWT_EXPIRES_IN || "30d") as jwt.SignOptions["expiresIn"];

export const signToken = (u: { id: string; email: string }) => jwt.sign({ sub: u.id, email: u.email }, secret(), { expiresIn });

/** 解出 token 裡的使用者 id；無效或過期回傳 null */
export function verifyToken(token: string | undefined | null): string | null {
  if (!token) return null;
  try {
    const p = jwt.verify(token, secret());
    return typeof p === "object" && typeof p.sub === "string" ? p.sub : null;
  } catch {
    return null;
  }
}
