import "server-only";
import { Pool } from "pg";

export type Kind = "design" | "illustrate" | "3d";
export const KINDS: Kind[] = ["design", "illustrate", "3d"];

// 開發模式熱更新時沿用同一個連線池
const g = globalThis as unknown as { __pgPool?: Pool; __schemaReady?: Promise<void> };

function pool() {
  if (!g.__pgPool) {
    if (!process.env.DATABASE_URL) throw new Error("缺少 DATABASE_URL，請在 .env.local 設定 PostgreSQL 連線字串");
    g.__pgPool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
  }
  return g.__pgPool;
}

const SEED: [Kind, string][] = [
  ["design", "Landing Page 改版"],
  ["illustrate", "角色設定 — 小狐狸"],
  ["3d", "產品展示 3D 場景"],
];

async function ensureSchema() {
  const p = pool();
  await p.query(`
    create table if not exists documents (
      id uuid primary key default gen_random_uuid(),
      kind text not null check (kind in ('design', 'illustrate', '3d')),
      name text not null,
      data jsonb,
      thumbnail text,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );
    create index if not exists documents_updated_idx on documents (updated_at desc);
  `);
  // 第一次建立時放入三個範例作品（data 為 null 代表使用編輯器內建的範例內容）
  const { rows } = await p.query("select count(*)::int as n from documents");
  if (rows[0].n === 0) {
    for (const [kind, name] of SEED) {
      await p.query("insert into documents (kind, name) values ($1, $2)", [kind, name]);
    }
  }
}

export async function db() {
  if (!g.__schemaReady) g.__schemaReady = ensureSchema().catch((e) => { g.__schemaReady = undefined; throw e; });
  await g.__schemaReady;
  return pool();
}

export const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
