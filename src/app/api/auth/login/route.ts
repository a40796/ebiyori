import { db } from "@/lib/db";
import { checkPassword, sessionResponse, unauthorized } from "@/lib/auth";

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { email?: string; password?: string };
  const email = String(b.email ?? "").trim().toLowerCase();
  const p = await db();
  const { rows } = await p.query("select id, email, name, password_hash from users where email = $1", [email]);
  if (!rows[0] || !(await checkPassword(String(b.password ?? ""), rows[0].password_hash))) {
    return unauthorized("Email 或密碼不正確");
  }
  return sessionResponse(rows[0]);
}
