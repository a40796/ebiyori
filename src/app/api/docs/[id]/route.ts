import { db, isUuid } from "@/lib/db";
import { currentUser, unauthorized } from "@/lib/auth";

const notFound = () => Response.json({ error: "找不到這個作品" }, { status: 404 });

export async function GET(req: Request, ctx: RouteContext<"/api/docs/[id]">) {
  const me = await currentUser(req);
  if (!me) return unauthorized();
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  const p = await db();
  const { rows } = await p.query("select id, kind, name, data, updated_at from documents where id = $1 and owner_id = $2", [id, me.id]);
  return rows[0] ? Response.json(rows[0]) : notFound();
}

// 儲存：可只更新名稱、內容或縮圖其中一部分
export async function PUT(req: Request, ctx: RouteContext<"/api/docs/[id]">) {
  const me = await currentUser(req);
  if (!me) return unauthorized();
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  const body = (await req.json().catch(() => null)) as { name?: string; data?: unknown; thumbnail?: string } | null;
  if (!body) return Response.json({ error: "內容格式不正確" }, { status: 400 });

  const sets: string[] = [];
  const vals: unknown[] = [];
  if (typeof body.name === "string" && body.name.trim()) { vals.push(body.name.trim().slice(0, 120)); sets.push(`name = $${vals.length}`); }
  if (body.data !== undefined) { vals.push(JSON.stringify(body.data)); sets.push(`data = $${vals.length}`); }
  if (typeof body.thumbnail === "string" && body.thumbnail.startsWith("data:image/")) { vals.push(body.thumbnail); sets.push(`thumbnail = $${vals.length}`); }
  if (!sets.length) return Response.json({ error: "沒有要更新的內容" }, { status: 400 });

  vals.push(id, me.id);
  const p = await db();
  const { rows } = await p.query(
    `update documents set ${sets.join(", ")}, updated_at = now() where id = $${vals.length - 1} and owner_id = $${vals.length} returning id, name, updated_at`,
    vals,
  );
  return rows[0] ? Response.json(rows[0]) : notFound();
}

export async function DELETE(req: Request, ctx: RouteContext<"/api/docs/[id]">) {
  const me = await currentUser(req);
  if (!me) return unauthorized();
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  const p = await db();
  const { rowCount } = await p.query("delete from documents where id = $1 and owner_id = $2", [id, me.id]);
  return rowCount ? new Response(null, { status: 204 }) : notFound();
}
