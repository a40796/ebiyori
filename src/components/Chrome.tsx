"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

const MODES: { href: string; label: string; icon: IconName; soft: string }[] = [
  { href: "/", label: "首頁", icon: "folder", soft: "#EFEAE2" },
  { href: "/design", label: "UI 設計", icon: "frame", soft: "var(--indigo-soft)" },
  { href: "/illustrate", label: "插畫", icon: "brush", soft: "var(--coral-soft)" },
  { href: "/3d", label: "3D", icon: "cube", soft: "var(--teal-soft)" },
];

/** 左側直立模式 Dock */
export function Dock() {
  const path = usePathname();
  return (
    <nav aria-label="模式" className="dock card" style={{ borderRadius: 24 }}>
      <div className="logo" title="絵日和 · ebiyori" aria-hidden="true">絵</div>
      <div className="dock-sep" />
      {MODES.map((m) => {
        const on = m.href === "/" ? path === "/" : path.startsWith(m.href);
        return (
          <Link
            key={m.href}
            href={m.href}
            className="dock-btn"
            aria-current={on ? "page" : undefined}
          >
            <span className="dock-tile" style={on ? { background: m.soft } : undefined}>
              <Icon name={m.icon} size={22} color="#1C1B19" />
            </span>
            {m.label}
          </Link>
        );
      })}
      <div className="dock-spacer" />
      <UserMenu />
    </nav>
  );
}

export type Tool<T extends string = string> = { id: T; label: string; icon: IconName; gapBefore?: boolean };

/** 頂部中央深色工具膠囊 */
export function Toolbar<T extends string>({
  tools,
  active,
  onChange,
  label,
}: {
  tools: Tool<T>[];
  active: T;
  onChange: (id: T) => void;
  label: string;
}) {
  return (
    <div role="toolbar" aria-label={label} className="toolbar">
      {tools.map((t) => (
        <span key={t.id} style={{ display: "contents" }}>
          {t.gapBefore && <span className="tool-gap" />}
          <button
            className="tool"
            aria-label={t.label}
            title={t.label}
            aria-pressed={active === t.id}
            onClick={() => onChange(t.id)}
          >
            <Icon name={t.icon} />
          </button>
        </span>
      ))}
    </div>
  );
}

/** 頂部列：文件名稱膠囊、工具列、協作者與動作 */
export function TopBar({
  title,
  meta,
  dot,
  center,
  right,
}: {
  title: ReactNode;
  meta: string;
  dot: string;
  center?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div className="topbar">
      <div className="doc-chip card">
        <span className="dot" style={{ background: dot }} />
        {typeof title === "string" ? <strong>{title}</strong> : title}
        <small>{meta}</small>
      </div>
      <div className="topbar-center">{center}</div>
      <div className="topbar-right">{right}</div>
    </div>
  );
}

export function Avatars({ people }: { people: [string, string][] }) {
  return (
    <div className="avatars">
      {people.map(([n, c]) => (
        <span key={n} className="avatar" style={{ background: c }}>{n}</span>
      ))}
    </div>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  display?: string;
  onChange: (v: number) => void;
}) {
  const p = ((value - min) / (max - min)) * 100;
  return (
    <label className="slider" style={{ display: "block" }}>
      <div className="slider-head">
        <span>{label}</span>
        <span>{display ?? value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ ["--p" as string]: `${p}%` }}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
  accent,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  accent?: string;
}) {
  return (
    <label className="toggle-row" style={accent ? { ["--accent" as string]: accent } : undefined}>
      <span>{label}</span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="switch" />
    </label>
  );
}

type Me = { id: string; name: string; email: string };
let mePromise: Promise<Me | null> | null = null;
const loadMe = () => (mePromise ??= fetch("/api/auth/me").then((r) => (r.ok ? r.json() : null)).catch(() => null));

/** Dock 底部的使用者頭像：點開顯示帳號與登出 */
function UserMenu() {
  const [me, setMe] = useState<Me | null>(null);
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => { loadMe().then(setMe); }, []);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("pointerdown", close); window.removeEventListener("keydown", esc); };
  }, [open]);

  const logout = async () => {
    setLeaving(true);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    mePromise = null;
    location.replace("/login");
  };

  const initial = me?.name.trim().charAt(0).toUpperCase() || "·";
  return (
    <div ref={box} style={{ position: "relative" }}>
      <button
        className="avatar"
        style={{ background: "var(--indigo)", width: 36, height: 36, borderRadius: 18, fontSize: 14 }}
        aria-label={me ? `帳號：${me.name}` : "帳號"}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {initial}
      </button>
      {open && (
        <div className="card user-menu" role="menu">
          <strong>{me?.name ?? "…"}</strong>
          <small>{me?.email}</small>
          <div className="divider" style={{ margin: "10px 0" }} />
          <button className="btn" role="menuitem" style={{ width: "100%" }} onClick={logout} disabled={leaving}>
            {leaving ? "登出中…" : "登出"}
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * 手機版：左右面板改成底部抽屜，用這排按鈕切換。
 * 在 .workspace 上標記 data-sheet，CSS 依此顯示對應的面板（桌面版不顯示這排按鈕）。
 */
export function MobileSheets({ left, right }: { left: string; right: string }) {
  const [open, setOpen] = useState<"left" | "right" | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const ws = bar.current?.closest(".workspace") as HTMLElement | null;
    if (!ws) return;
    if (open) ws.dataset.sheet = open;
    else delete ws.dataset.sheet;
  }, [open]);
  const btn = (k: "left" | "right", label: string) => (
    <button className="pill" aria-pressed={open === k} onClick={() => setOpen((o) => (o === k ? null : k))}>
      {label}
    </button>
  );
  return (
    <div ref={bar} className="sheet-switch card" role="group" aria-label="面板">
      {btn("left", left)}
      {btn("right", right)}
    </div>
  );
}
