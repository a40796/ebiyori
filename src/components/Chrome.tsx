"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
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
      <div style={{ flex: 1 }} />
      <span className="avatar" style={{ background: "var(--indigo)" }} title="我">A</span>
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
