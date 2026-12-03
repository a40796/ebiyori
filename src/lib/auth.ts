import "server-only";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { COOKIE, signToken, verifyToken } from "@/lib/token";

export { COOKIE };

export type User = { id: string; email: string; name: string };
export const publicUser = (u: User): User => ({ id: u.id, email: u.email, name: u.name });

export const hashPassword = (pw: string) => bcrypt.hash(pw, 10);
export const checkPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);

/** 從 Authorization: Bearer 或 httpOnly cookie 取出 token */
export function tokenFrom(req: Request) {
  const h = req.headers.get("authorization") ?? "";
  if (h.startsWith("Bearer ")) return h.slice(7);
  const m = (req.headers.get("cookie") ?? "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : null;
}

export const unauthorized = (msg = "請先登入") => Response.json({ error: msg }, { status: 401 });

/** 驗證請求並回傳目前使用者；未登入回傳 null */
export async function currentUser(req: Request): Promise<User | null> {
  const id = verifyToken(tokenFrom(req));
  if (!id) return null;
  const p = await db();
  const { rows } = await p.query("select id, email, name from users where id = $1", [id]);
  return rows[0] ?? null;
}

const MAX_AGE = 60 * 60 * 24 * 30;
const cookie = (value: string, maxAge: number) =>
  `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;

/** 登入成功：回傳 token 與使用者（給 App 用 Bearer），同時設定 httpOnly cookie（給網頁用） */
export function sessionResponse(u: User, status = 200) {
  const token = signToken(u);
  return Response.json({ token, user: publicUser(u) }, { status, headers: { "Set-Cookie": cookie(token, MAX_AGE) } });
}

export function logoutResponse() {
  return new Response(null, { status: 204, headers: { "Set-Cookie": cookie("", 0) } });
}
