import { db, KINDS, type Kind } from "@/lib/db";
import { currentUser, unauthorized } from "@/lib/auth";

// 作品列表（不含內容，只有縮圖與時間）
export async function GET(req: Request) {
  const me = await currentUser(req);
  if (!me) return unauthorized();
  const kind = new URL(req.url).searchParams.get("kind");
  const p = await db();
  const { rows } = kind && KINDS.includes(kind as Kind)
    ? await p.query("select id, kind, name, thumbnail, updated_at from documents where owner_id = $1 and kind = $2 order by updated_at desc", [me.id, kind])
    : await p.query("select id, kind, name, thumbnail, updated_at from documents where owner_id = $1 order by updated_at desc", [me.id]);
  return Response.json(rows);
}

const DEFAULT_NAME: Record<Kind, string> = { design: "未命名設計", illustrate: "未命名插畫", "3d": "未命名場景" };

// 新增作品：data 為 null，編輯器會給一張空白畫布
export async function POST(req: Request) {
  const me = await currentUser(req);
  if (!me) return unauthorized();
  const body = (await req.json().catch(() => ({}))) as { kind?: string; name?: string };
  if (!body.kind || !KINDS.includes(body.kind as Kind)) return Response.json({ error: "kind 不正確" }, { status: 400 });
  const kind = body.kind as Kind;
  const name = (body.name ?? "").trim().slice(0, 120) || DEFAULT_NAME[kind];
  const p = await db();
  const { rows } = await p.query(
    "insert into documents (kind, name, data, owner_id) values ($1, $2, $3, $4) returning id, kind, name, updated_at",
    [kind, name, JSON.stringify({ blank: true }), me.id],
  );
  return Response.json(rows[0], { status: 201 });
}
