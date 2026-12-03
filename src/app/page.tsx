"use client";

import { apiFetch } from "@/lib/api";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Dock } from "@/components/Chrome";
import { Icon, type IconName } from "@/components/Icon";
import styles from "./home.module.css";

type Kind = "design" | "illustrate" | "3d";

const KINDS: Record<Kind, { label: string; href: string; icon: IconName; color: string; soft: string; desc: string }> = {
  design: { label: "UI 設計", href: "/design", icon: "frame", color: "var(--indigo)", soft: "var(--indigo-soft)", desc: "網頁、App 介面與元件" },
  illustrate: { label: "插畫", href: "/illustrate", icon: "brush", color: "var(--coral)", soft: "var(--coral-soft)", desc: "筆刷、圖層與壓感" },
  "3d": { label: "3D", href: "/3d", icon: "cube", color: "var(--teal)", soft: "var(--teal-soft)", desc: "場景、材質與光影" },
};

type DocRow = { id: string; kind: Kind; name: string; thumbnail: string | null; updated_at: string };

function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "剛剛";
  if (s < 3600) return `${Math.floor(s / 60)} 分鐘前`;
  if (s < 86400) return `${Math.floor(s / 3600)} 小時前`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} 天前`;
  return new Date(iso).toLocaleDateString("zh-TW");
}

function Thumb({ kind }: { kind: Kind }) {
  if (kind === "design")
    return (
      <div className={styles.thumb} style={{ background: "var(--indigo-soft)" }}>
        <div className={styles.mockPage}>
          <span style={{ width: "40%", height: 8, background: "#1C1B19" }} />
          <span style={{ width: "70%", height: 5, background: "#D7D2C9" }} />
          <span style={{ width: 44, height: 12, borderRadius: 6, background: "var(--coral)" }} />
          <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
            <i style={{ background: "var(--indigo-soft)" }} />
            <i style={{ background: "var(--coral-soft)" }} />
            <i style={{ background: "var(--teal-soft)" }} />
          </div>
        </div>
      </div>
    );
  if (kind === "illustrate")
    return (
      <div className={styles.thumb} style={{ background: "#BFE3F0" }}>
        <svg viewBox="0 0 200 120" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <circle cx="160" cy="30" r="16" fill="#FFD98A" />
          <path d="M0 80 L50 40 L90 70 L130 35 L200 75 L200 120 L0 120Z" fill="#8FB9A8" />
          <path d="M0 95 C60 80 120 110 200 90 L200 120 L0 120Z" fill="#557F63" />
          <path d="M90 100 C88 78 98 66 112 62 L116 46 L124 58 L132 46 L134 64 C146 72 146 92 138 100Z" fill="#E8602C" stroke="#2B2B2B" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      </div>
    );
  return (
    <div className={styles.thumb} style={{ background: "linear-gradient(180deg,#EDE7DD,#D6CDBF)" }}>
      <svg viewBox="0 0 200 120" width="100%" height="100%" aria-hidden="true">
        <ellipse cx="100" cy="100" rx="40" ry="7" fill="#5A4A35" opacity=".2" />
        <path d="M100 38 L130 54 L100 70 L70 54Z" fill="#9AA3FF" />
        <path d="M70 54 L100 70 L100 100 L70 84Z" fill="#3D4BE0" />
        <path d="M100 70 L130 54 L130 84 L100 100Z" fill="#2A35A8" />
        <circle cx="160" cy="72" r="16" fill="#18B998" />
      </svg>
    </div>
  );
}

export default function Home() {
  const router = useRouter();
  const [filter, setFilter] = useState<"all" | Kind>("all");
  const [q, setQ] = useState("");
  const [docs, setDocs] = useState<DocRow[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [creating, setCreating] = useState<Kind | null>(null);

  useEffect(() => {
    apiFetch("/api/docs")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("無法連線到資料庫"))))
      .then(setDocs)
      .catch((e) => setErr(String(e.message ?? e)));
  }, []);

  const create = async (kind: Kind) => {
    setCreating(kind);
    try {
      const r = await apiFetch("/api/docs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind }) });
      if (!r.ok) throw new Error("新增失敗");
      const d = await r.json();
      router.push(`${KINDS[kind].href}/${d.id}`);
    } catch (e) {
      setErr(String((e as Error).message));
      setCreating(null);
    }
  };

  const remove = async (d: DocRow) => {
    if (!window.confirm(`確定要刪除「${d.name}」嗎？刪除後無法復原。`)) return;
    const r = await apiFetch(`/api/docs/${d.id}`, { method: "DELETE" });
    if (r.ok) setDocs((all) => all?.filter((x) => x.id !== d.id) ?? null);
  };

  const shown = (docs ?? []).filter((f) => (filter === "all" || f.kind === filter) && f.name.includes(q.trim()));

  return (
    <main className="workspace">
      <Dock />
      <div className={styles.scroll}>
        <header className={styles.header}>
          <div>
            <p className={styles.kicker}>絵日和 · ebiyori</p>
            <h1 className={styles.h1}>今天想畫點什麼？</h1>
          </div>
          <div style={{ flex: 1 }} />
          <label className={`${styles.search} card`}>
            <Icon name="search" size={16} color="var(--ink-3)" />
            <input placeholder="搜尋檔案" value={q} onChange={(e) => setQ(e.target.value)} aria-label="搜尋檔案" />
          </label>
        </header>

        <section aria-label="快速新增" className={styles.quick}>
          {(Object.keys(KINDS) as Kind[]).map((k) => {
            const m = KINDS[k];
            return (
              <button key={k} className={`${styles.quickCard} card`} onClick={() => create(k)} disabled={!!creating}>
                <span className={styles.quickIcon} style={{ background: m.soft }}>
                  <Icon name={m.icon} size={24} color={m.color} />
                </span>
                <span>
                  <strong className="serif">{creating === k ? "建立中…" : `新增${m.label}`}</strong>
                  <small>{m.desc}</small>
                </span>
                <span className={styles.plus} style={{ background: m.color }}>
                  <Icon name="plus" size={16} color="#fff" />
                </span>
              </button>
            );
          })}
        </section>

        <div className={styles.filterRow}>
          <h2 className="card-title" style={{ fontSize: 18 }}>最近的檔案</h2>
          <div style={{ display: "flex", gap: 6 }}>
            {([["all", "全部"], ["design", "UI 設計"], ["illustrate", "插畫"], ["3d", "3D"]] as const).map(([id, label]) => (
              <button key={id} className="pill" aria-pressed={filter === id} onClick={() => setFilter(id)}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {err && <p className="panel-empty" style={{ margin: "0 0 16px" }}>{err}（請確認 Postgres.app 有在執行，並檢查 .env.local 的 DATABASE_URL）</p>}
        <section aria-label="檔案" className={styles.grid}>
          {shown.map((f) => {
            const m = KINDS[f.kind];
            return (
              <div key={f.id} className={`${styles.file} card`}>
                <Link href={`${m.href}/${f.id}`} className={styles.fileLink}>
                  {f.thumbnail ? (
                    <div className={styles.thumb} style={{ background: "var(--field)" }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={f.thumbnail} alt="" className={styles.thumbImg} />
                    </div>
                  ) : (
                    <Thumb kind={f.kind} />
                  )}
                  <div className={styles.fileMeta}>
                    <span className={styles.kindDot} style={{ background: m.color }} />
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <strong>{f.name}</strong>
                      <small>{m.label} · {ago(f.updated_at)}</small>
                    </span>
                  </div>
                </Link>
                <button className={styles.delete} aria-label={`刪除 ${f.name}`} onClick={() => remove(f)}>
                  <Icon name="trash" size={15} />
                </button>
              </div>
            );
          })}
          {docs && shown.length === 0 && <p className="panel-empty">{docs.length ? "找不到符合的檔案。" : "還沒有作品，從上面新增一個吧。"}</p>}
          {!docs && !err && <p className="panel-empty">載入中…</p>}
        </section>
      </div>
    </main>
  );
}
