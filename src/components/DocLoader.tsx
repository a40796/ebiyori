"use client";

import { apiFetch } from "@/lib/api";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useState, type ReactNode } from "react";
import { STATUS_TEXT, useDocument, type Doc, type SaveStatus } from "@/lib/useDocument";
import { Dock } from "./Chrome";

export type Kind = "design" | "illustrate" | "3d";
export const KIND_PATH: Record<Kind, string> = { design: "/design", illustrate: "/illustrate", "3d": "/3d" };

export type EditorProps<T> = {
  doc: Doc<T>;
  status: SaveStatus;
  save: (patch: { data?: T; name?: string; thumbnail?: string }) => void;
};

function Centered({ children }: { children: ReactNode }) {
  return (
    <main className="workspace">
      <Dock />
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 12, color: "var(--ink-2)", fontSize: 14 }}>
        {children}
      </div>
    </main>
  );
}

/** 從資料庫載入作品後才顯示編輯器，讓編輯器能直接用載入的內容當初始狀態 */
export function DocLoader<T>({
  params,
  kind,
  delay,
  render,
}: {
  params: Promise<{ id: string }>;
  kind: Kind;
  delay?: number;
  render: (p: EditorProps<T>) => ReactNode;
}) {
  const { id } = use(params);
  const { doc, status, error, save } = useDocument<T>(id, delay);
  if (error) {
    return (
      <Centered>
        <p style={{ margin: 0 }}>無法開啟這個作品：{error}</p>
        <Link href="/" className="btn">回首頁</Link>
      </Centered>
    );
  }
  if (!doc) return <Centered>載入中…</Centered>;
  if (doc.kind !== kind) {
    return (
      <Centered>
        <p style={{ margin: 0 }}>這個作品不是這種模式的檔案。</p>
        <Link href={`${KIND_PATH[doc.kind as Kind]}/${doc.id}`} className="btn btn-coral">用正確的模式開啟</Link>
      </Centered>
    );
  }
  return <>{render({ doc, status, save })}</>;
}

/** 開啟這個模式最近編輯的作品；沒有的話新增一個 */
export function OpenLatest({ kind }: { kind: Kind }) {
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      const list = await apiFetch(`/api/docs?kind=${kind}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error("無法連線到資料庫"))));
      let id = list[0]?.id as string | undefined;
      if (!id) {
        const created = await apiFetch("/api/docs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind }) }).then((r) => r.json());
        id = created.id;
      }
      if (alive) router.replace(`${KIND_PATH[kind]}/${id}`);
    })().catch((e) => alive && setErr(String(e.message ?? e)));
    return () => { alive = false; };
  }, [kind, router]);
  return <Centered>{err ? <>無法開啟：{err}</> : "開啟最近的作品…"}</Centered>;
}

/** 頂部可編輯的作品名稱 */
export function DocTitle({ name, onRename }: { name: string; onRename: (n: string) => void }) {
  const [v, setV] = useState(name);
  const commit = () => {
    const t = v.trim();
    if (t && t !== name) onRename(t);
    else setV(name);
  };
  return (
    <input
      className="doc-title"
      value={v}
      aria-label="作品名稱"
      size={Math.max(4, [...v].length * 2)}
      onChange={(e) => setV(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); if (e.key === "Escape") { setV(name); (e.target as HTMLInputElement).blur(); } }}
    />
  );
}

export { STATUS_TEXT };
