import { db, SEED } from "@/lib/db";
import { hashPassword, sessionResponse } from "@/lib/auth";

const bad = (error: string) => Response.json({ error }, { status: 400 });

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { email?: string; password?: string; name?: string };
  const email = String(b.email ?? "").trim().toLowerCase();
  const password = String(b.password ?? "");
  const name = String(b.name ?? "").trim();
  if (!name || name.length > 40) return bad("請輸入名字（40 字以內）");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad("Email 格式不正確");
  if (password.length < 8 || password.length > 100) return bad("密碼至少 8 個字元");

  const p = await db();
  const exists = await p.query("select 1 from users where email = $1", [email]);
  if (exists.rowCount) return bad("這個 Email 已經註冊過，請直接登入");

  const { rows } = await p.query(
    "insert into users (email, password_hash, name) values ($1, $2, $3) on conflict (email) do nothing returning id, email, name",
    [email, await hashPassword(password), name],
  );
  if (!rows[0]) return bad("這個 Email 已經註冊過，請直接登入");
  // 新帳號先放三個範例作品（data 為 null 代表使用編輯器內建範例）
  for (const [kind, docName] of SEED) {
    await p.query("insert into documents (kind, name, owner_id) values ($1, $2, $3)", [kind, docName, rows[0].id]);
  }
  return sessionResponse(rows[0], 201);
}
