import "server-only";
import { Pool } from "pg";

export type Kind = "design" | "illustrate" | "3d";
export const KINDS: Kind[] = ["design", "illustrate", "3d"];

// 開發模式熱更新時沿用同一個連線池
const g = globalThis as unknown as { __pgPool?: Pool; __schemaV2?: Promise<void> };

function pool() {
  if (!g.__pgPool) {
    if (!process.env.DATABASE_URL) throw new Error("缺少 DATABASE_URL，請在 .env.local 設定 PostgreSQL 連線字串");
    g.__pgPool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
  }
  return g.__pgPool;
}

export const SEED: [Kind, string][] = [
  ["design", "Landing Page 改版"],
  ["illustrate", "角色設定 — 小狐狸"],
  ["3d", "產品展示 3D 場景"],
];

async function ensureSchema() {
  const p = pool();
  await p.query(`
    create table if not exists users (
      id uuid primary key default gen_random_uuid(),
      email text not null unique,
      password_hash text not null,
      name text not null,
      created_at timestamptz not null default now()
    );
    create table if not exists documents (
      id uuid primary key default gen_random_uuid(),
      kind text not null check (kind in ('design', 'illustrate', '3d')),
      name text not null,
      data jsonb,
      thumbnail text,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );
    alter table documents add column if not exists owner_id uuid references users(id) on delete cascade;
    create index if not exists documents_updated_idx on documents (updated_at desc);
    create index if not exists documents_owner_idx on documents (owner_id, updated_at desc);
  `);
}

export async function db() {
  if (!g.__schemaV2) g.__schemaV2 = ensureSchema().catch((e) => { g.__schemaV2 = undefined; throw e; });
  await g.__schemaV2;
  return pool();
}

export const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
