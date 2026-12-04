"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPE } from "react";
import { Avatars, Dock, MobileSheets, Slider, Toggle, Toolbar, TopBar, type Tool } from "@/components/Chrome";
import { Icon, type IconName } from "@/components/Icon";
import { DocTitle, STATUS_TEXT, type EditorProps } from "@/components/DocLoader";
import { isBlank } from "@/lib/useDocument";
import s from "./design.module.css";

type ShapeType = "frame" | "rect" | "ellipse" | "text";
type Shape = {
  id: string;
  type: ShapeType;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
  radius: number;
  opacity: number;
  shadow: boolean;
  text?: string;
  fontSize?: number;
  color?: string;
  serif?: boolean;
};
type Comment = { id: string; x: number; y: number; who: string; color: string; text: string };
type ToolId = "select" | "frame" | "rect" | "ellipse" | "text" | "hand" | "comment";

const TOOLS: Tool<ToolId>[] = [
  { id: "select", label: "選取 (V)", icon: "cursor" },
  { id: "frame", label: "框架 (F)", icon: "frame" },
  { id: "rect", label: "矩形 (R)", icon: "square" },
  { id: "ellipse", label: "橢圓 (O)", icon: "circle" },
  { id: "text", label: "文字 (T)", icon: "text" },
  { id: "hand", label: "平移 (H)", icon: "hand" },
  { id: "comment", label: "留言 (C)", icon: "comment" },
];
const KEYS: Record<string, ToolId> = { v: "select", f: "frame", r: "rect", o: "ellipse", t: "text", h: "hand", c: "comment" };
const TYPE_ICON: Record<ShapeType, IconName> = { frame: "frame", rect: "square", ellipse: "circle", text: "text" };
const PALETTE = ["#3D4BE0", "#FF5B2E", "#0FA58A", "#FFC53D", "#1C1B19", "#FFE5DC", "#E4E7FF", "#D9F3EC", "#FFFFFF"];
const ART_W = 720;
/** 預設縮放：桌面 92%，手機依螢幕寬度縮到放得下 */
const fitZoom = () => (typeof window === "undefined" || window.innerWidth > 768 ? 0.92 : +Math.min(0.92, (window.innerWidth - 24) / ART_W).toFixed(2));
const ART_H = 640;

const uid = () => `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export type DesignData = { shapes: Shape[]; comments: Comment[] };

const base = { opacity: 100, shadow: false, radius: 0 };
const INITIAL: Shape[] = [
  { ...base, id: "s1", type: "text", name: "Logo", x: 32, y: 24, w: 120, h: 24, fill: "transparent", text: "● Lumen", fontSize: 16, color: "#1C1B19", serif: true },
  { ...base, id: "s2", type: "rect", name: "登入按鈕", x: 600, y: 20, w: 88, h: 34, fill: "#1C1B19", radius: 17, text: "登入", fontSize: 12, color: "#FFFFFF" },
  { ...base, id: "s3", type: "text", name: "主標題", x: 32, y: 104, w: 300, h: 110, fill: "transparent", text: "把靈感\n畫成產品", fontSize: 44, color: "#1C1B19", serif: true },
  { ...base, id: "s4", type: "text", name: "副標題", x: 32, y: 226, w: 320, h: 48, fill: "transparent", text: "介面、插畫與 3D 在同一張畫布上完成，\n團隊即時一起改。", fontSize: 14, color: "#6F6A62" },
  { ...base, id: "s5", type: "rect", name: "CTA 按鈕", x: 32, y: 296, w: 150, h: 44, fill: "#FF5B2E", radius: 22, text: "免費試用 →", fontSize: 14, color: "#FFFFFF" },
  { ...base, id: "s6", type: "frame", name: "Hero 圖片", x: 390, y: 96, w: 298, h: 250, fill: "#FFE5DC", radius: 24, shadow: true },
  { ...base, id: "s7", type: "ellipse", name: "圓形", x: 420, y: 160, w: 130, h: 130, fill: "#FF5B2E", opacity: 90 },
  { ...base, id: "s8", type: "rect", name: "方塊", x: 540, y: 196, w: 96, h: 96, fill: "#3D4BE0", radius: 24, opacity: 90 },
  { ...base, id: "s9", type: "ellipse", name: "小圓點", x: 620, y: 120, w: 34, h: 34, fill: "#FFC53D" },
  { ...base, id: "s10", type: "rect", name: "Card / 介面", x: 32, y: 400, w: 200, h: 200, fill: "#E4E7FF", radius: 20, text: "介面", fontSize: 17, color: "#1C1B19" },
  { ...base, id: "s11", type: "rect", name: "Card / 插畫", x: 260, y: 400, w: 200, h: 200, fill: "#FFE5DC", radius: 20, text: "插畫", fontSize: 17, color: "#1C1B19" },
  { ...base, id: "s12", type: "rect", name: "Card / 3D", x: 488, y: 400, w: 200, h: 200, fill: "#D9F3EC", radius: 20, text: "3D", fontSize: 17, color: "#1C1B19" },
];
const INITIAL_COMMENTS: Comment[] = [{ id: "c1", x: 250, y: 160, who: "M", color: "#FF5B2E", text: "標題字可以再大一點嗎？" }];

type Drag =
  | { kind: "move"; id: string; sx: number; sy: number; ox: number; oy: number }
  | { kind: "resize"; id: string; corner: string; sx: number; sy: number; o: Shape }
  | { kind: "create"; id: string; sx: number; sy: number }
  | { kind: "pan"; sx: number; sy: number; ox: number; oy: number };

function toJSX(shapes: Shape[]) {
  const lines = shapes.map((sh) => {
    const st: Record<string, string | number> = {
      position: "absolute", left: sh.x, top: sh.y, width: sh.w, height: sh.h,
    };
    if (sh.fill !== "transparent") st.background = sh.fill;
    if (sh.type === "ellipse") st.borderRadius = "50%";
    else if (sh.radius) st.borderRadius = sh.radius;
    if (sh.opacity !== 100) st.opacity = sh.opacity / 100;
    if (sh.shadow) st.boxShadow = "0 12px 32px rgba(64,46,26,.12)";
    if (sh.text) {
      st.color = sh.color ?? "#1C1B19";
      st.fontSize = sh.fontSize ?? 14;
      if (sh.type !== "text") Object.assign(st, { display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700 });
    }
    const style = JSON.stringify(st).replace(/"(\w+)":/g, "$1: ").replace(/,/g, ", ");
    const body = sh.text ? sh.text.split("\n").join("<br />") : "";
    return `      {/* ${sh.name} */}\n      <div style={${style}}>${body}</div>`;
  });
  return `export default function Page() {\n  return (\n    <div style={{ position: "relative", width: ${ART_W}, height: ${ART_H}, background: "#fff" }}>\n${lines.join("\n")}\n    </div>\n  );\n}\n`;
}

/** 把設計畫成小縮圖，存進資料庫給首頁使用 */
function makeThumb(shapes: Shape[]) {
  const W = 360, k = W / ART_W;
  const c = document.createElement("canvas");
  c.width = W; c.height = Math.round(ART_H * k);
  const x = c.getContext("2d")!;
  x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
  x.scale(k, k);
  for (const sh of shapes) {
    x.globalAlpha = sh.opacity / 100;
    if (sh.fill !== "transparent") {
      x.fillStyle = sh.fill;
      x.beginPath();
      if (sh.type === "ellipse") x.ellipse(sh.x + sh.w / 2, sh.y + sh.h / 2, sh.w / 2, sh.h / 2, 0, 0, Math.PI * 2);
      else x.roundRect(sh.x, sh.y, sh.w, sh.h, Math.min(sh.radius, sh.w / 2, sh.h / 2));
      x.fill();
    }
    if (sh.text) {
      x.fillStyle = sh.color ?? "#1C1B19";
      const fs = sh.fontSize ?? 14;
      x.font = `700 ${fs}px "Noto Sans TC", sans-serif`;
      x.textBaseline = "top";
      x.textAlign = sh.type === "text" ? "left" : "center";
      sh.text.split("\n").forEach((line, i) => {
        const tx = sh.type === "text" ? sh.x : sh.x + sh.w / 2;
        const ty = sh.type === "text" ? sh.y + i * fs * 1.2 : sh.y + sh.h / 2 - fs / 2;
        x.fillText(line, tx, ty);
      });
    }
  }
  return c.toDataURL("image/jpeg", 0.8);
}

export default function DesignEditor({ doc, status, save }: EditorProps<DesignData>) {
  const init = useMemo<DesignData>(() => {
    if (isBlank(doc.data)) return { shapes: [], comments: [] };
    return (doc.data as DesignData | null) ?? { shapes: INITIAL, comments: INITIAL_COMMENTS };
  }, [doc]);
  const [shapes, setShapes] = useState<Shape[]>(init.shapes);
  const [comments, setComments] = useState<Comment[]>(init.comments);
  const [name, setName] = useState(doc.name);

  // 內容一有變動就自動儲存（第一次載入時也存一次，讓範例內容與縮圖寫進資料庫）
  const firstSave = useRef(doc.data !== null);
  useEffect(() => {
    if (firstSave.current) { firstSave.current = false; return; }
    const t = setTimeout(() => save({ data: { shapes, comments }, thumbnail: makeThumb(shapes) }), 600);
    return () => clearTimeout(t);
  }, [shapes, comments, save]);
  const [sel, setSel] = useState<string | null>(null);
  const [tool, setTool] = useState<ToolId>("select");
  const [zoom, setZoom] = useState(fitZoom);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [tab, setTab] = useState<"style" | "code">("style");
  const [page, setPage] = useState("首頁");
  const [editingText, setEditingText] = useState<string | null>(null);
  const drag = useRef<Drag | null>(null);
  const artRef = useRef<HTMLDivElement>(null);

  const selected = shapes.find((x) => x.id === sel) ?? null;
  const update = useCallback((id: string, patch: Partial<Shape>) => {
    setShapes((all) => all.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  }, []);

  const toArt = (e: { clientX: number; clientY: number }) => {
    const r = artRef.current!.getBoundingClientRect();
    return { x: Math.round((e.clientX - r.left) / zoom), y: Math.round((e.clientY - r.top) / zoom) };
  };

  // 鍵盤快捷鍵
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if ((e.key === "Delete" || e.key === "Backspace") && sel) {
        setShapes((all) => all.filter((x) => x.id !== sel));
        setSel(null);
        return;
      }
      if (e.key === "Escape") { setSel(null); setTool("select"); return; }
      if (e.metaKey || e.ctrlKey) return;
      const t = KEYS[e.key.toLowerCase()];
      if (t) setTool(t);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sel]);

  const onStageDown = (e: RPE) => {
    if (e.button !== 0) return;
    if (tool === "hand" || e.altKey) {
      drag.current = { kind: "pan", sx: e.clientX, sy: e.clientY, ox: pan.x, oy: pan.y };
      (e.target as Element).setPointerCapture?.(e.pointerId);
      return;
    }
    if (!artRef.current) return;
    const p = toArt(e);
    if (tool === "comment") {
      const text = window.prompt("留言內容");
      if (text) setComments((c) => [...c, { id: uid(), x: p.x, y: p.y, who: "A", color: "#3D4BE0", text }]);
      setTool("select");
      return;
    }
    if (tool === "text") {
      const id = uid();
      setShapes((all) => [...all, { ...base, id, type: "text", name: "文字", x: p.x, y: p.y, w: 160, h: 28, fill: "transparent", text: "輸入文字", fontSize: 18, color: "#1C1B19" }]);
      setSel(id);
      setEditingText(id);
      setTool("select");
      return;
    }
    if (tool === "frame" || tool === "rect" || tool === "ellipse") {
      const id = uid();
      const names = { frame: "框架", rect: "矩形", ellipse: "橢圓" };
      const fill = tool === "frame" ? "#FFFFFF" : tool === "rect" ? "#3D4BE0" : "#FF5B2E";
      setShapes((all) => [...all, { ...base, id, type: tool, name: names[tool], x: p.x, y: p.y, w: 1, h: 1, fill, radius: tool === "frame" ? 16 : 0, shadow: tool === "frame" }]);
      setSel(id);
      drag.current = { kind: "create", id, sx: p.x, sy: p.y };
      (e.target as Element).setPointerCapture?.(e.pointerId);
      return;
    }
    setSel(null);
    setEditingText(null);
  };

  const onShapeDown = (e: RPE, sh: Shape) => {
    if (tool !== "select" || e.button !== 0) return;
    e.stopPropagation();
    setSel(sh.id);
    if (editingText === sh.id) return;
    const p = toArt(e);
    drag.current = { kind: "move", id: sh.id, sx: p.x, sy: p.y, ox: sh.x, oy: sh.y };
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  };

  const onHandleDown = (e: RPE, corner: string) => {
    if (!selected) return;
    e.stopPropagation();
    const p = toArt(e);
    drag.current = { kind: "resize", id: selected.id, corner, sx: p.x, sy: p.y, o: selected };
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  };

  const onMove = (e: RPE) => {
    const d = drag.current;
    if (!d) return;
    if (d.kind === "pan") {
      setPan({ x: d.ox + e.clientX - d.sx, y: d.oy + e.clientY - d.sy });
      return;
    }
    const p = toArt(e);
    if (d.kind === "move") update(d.id, { x: d.ox + p.x - d.sx, y: d.oy + p.y - d.sy });
    if (d.kind === "create") {
      let w = p.x - d.sx, h = p.y - d.sy;
      if (e.shiftKey) { const m = Math.max(Math.abs(w), Math.abs(h)); w = Math.sign(w || 1) * m; h = Math.sign(h || 1) * m; }
      update(d.id, { x: Math.min(d.sx, d.sx + w), y: Math.min(d.sy, d.sy + h), w: Math.max(1, Math.abs(w)), h: Math.max(1, Math.abs(h)) });
    }
    if (d.kind === "resize") {
      const dx = p.x - d.sx, dy = p.y - d.sy, o = d.o;
      let { x, y, w, h } = o;
      if (d.corner.includes("e")) w = o.w + dx;
      if (d.corner.includes("s")) h = o.h + dy;
      if (d.corner.includes("w")) { w = o.w - dx; x = o.x + dx; }
      if (d.corner.includes("n")) { h = o.h - dy; y = o.y + dy; }
      if (w < 4) { if (d.corner.includes("w")) x = o.x + o.w - 4; w = 4; }
      if (h < 4) { if (d.corner.includes("n")) y = o.y + o.h - 4; h = 4; }
      update(d.id, { x, y, w, h });
    }
  };

  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.kind === "create") {
      setShapes((all) => all.map((x) => (x.id === d.id && x.w < 6 && x.h < 6 ? { ...x, w: 120, h: 120 } : x)));
      setTool("select");
    }
  };

  const reorder = (dir: 1 | -1) => {
    if (!sel) return;
    setShapes((all) => {
      const i = all.findIndex((x) => x.id === sel);
      const j = i + dir;
      if (j < 0 || j >= all.length) return all;
      const next = [...all];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  };
  const duplicate = () => {
    if (!selected) return;
    const id = uid();
    setShapes((all) => [...all, { ...selected, id, name: selected.name + " 副本", x: selected.x + 16, y: selected.y + 16 }]);
    setSel(id);
  };
  const remove = () => {
    if (!sel) return;
    setShapes((all) => all.filter((x) => x.id !== sel));
    setSel(null);
  };

  const code = useMemo(() => toJSX(shapes), [shapes]);
  const [copied, setCopied] = useState(false);

  const stageCursor = tool === "hand" ? "grab" : tool === "select" ? "default" : "crosshair";

  return (
    <main className="workspace">
      <Dock />
      <TopBar
        title={<DocTitle name={name} onRename={(n) => { setName(n); save({ name: n }); }} />}
        meta={STATUS_TEXT[status]}
        dot="var(--indigo)"
        center={<Toolbar label="設計工具" tools={TOOLS} active={tool} onChange={setTool} />}
        right={
          <>
            <Avatars people={[["A", "#3D4BE0"], ["M", "#FF5B2E"], ["K", "#0FA58A"]]} />
            <button className="btn">預覽</button>
            <button className="btn btn-dark">分享</button>
          </>
        }
      />

      {/* 畫布舞台 */}
      <div
        className={s.stage}
        style={{ cursor: stageCursor }}
        onPointerDown={onStageDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onWheel={(e) => {
          if (e.ctrlKey || e.metaKey) setZoom((z) => Math.min(3, Math.max(0.25, z - e.deltaY * 0.002)));
          else setPan((p) => ({ x: p.x - e.deltaX, y: p.y - e.deltaY }));
        }}
      >
        <div className={s.world} style={{ transform: `translate(calc(-50% + ${pan.x}px), calc(-50% + ${pan.y}px)) scale(${zoom})` }}>
          <div className={s.artLabel}>{name} · {page}</div>
          <div ref={artRef} className={s.artboard} style={{ width: ART_W, height: ART_H }}>
            {shapes.map((sh) => (
              <div
                key={sh.id}
                className={s.shape}
                onPointerDown={(e) => onShapeDown(e, sh)}
                onDoubleClick={() => sh.text !== undefined && setEditingText(sh.id)}
                style={{
                  left: sh.x, top: sh.y, width: sh.w, height: sh.h,
                  background: sh.fill,
                  borderRadius: sh.type === "ellipse" ? "50%" : sh.radius,
                  opacity: sh.opacity / 100,
                  boxShadow: sh.shadow ? "0 12px 32px rgba(64,46,26,.14)" : undefined,
                  color: sh.color,
                  fontSize: sh.fontSize,
                  fontFamily: sh.serif ? "var(--font-serif)" : undefined,
                  fontWeight: sh.serif || sh.type !== "text" ? 700 : 400,
                  justifyContent: sh.type === "text" ? "flex-start" : "center",
                  alignItems: sh.type === "text" ? "flex-start" : "center",
                  lineHeight: sh.type === "text" ? 1.2 : 1,
                  cursor: tool === "select" ? "move" : undefined,
                }}
              >
                {editingText === sh.id ? (
                  <textarea
                    autoFocus
                    className={s.textEdit}
                    value={sh.text}
                    onChange={(e) => update(sh.id, { text: e.target.value })}
                    onBlur={() => setEditingText(null)}
                    onPointerDown={(e) => e.stopPropagation()}
                  />
                ) : (
                  sh.text && <span style={{ whiteSpace: "pre-wrap" }}>{sh.text}</span>
                )}
              </div>
            ))}

            {selected && (
              <>
                <div className={s.selBox} style={{ left: selected.x, top: selected.y, width: selected.w, height: selected.h, borderRadius: selected.type === "ellipse" ? "50%" : selected.radius }} />
                {["nw", "ne", "sw", "se"].map((c) => (
                  <span
                    key={c}
                    className={s.handle}
                    onPointerDown={(e) => onHandleDown(e, c)}
                    style={{
                      left: (c.includes("w") ? selected.x : selected.x + selected.w) - 6,
                      top: (c.includes("n") ? selected.y : selected.y + selected.h) - 6,
                      cursor: c === "nw" || c === "se" ? "nwse-resize" : "nesw-resize",
                    }}
                  />
                ))}
                <div className={s.sizeBadge} style={{ left: selected.x + selected.w / 2, top: selected.y + selected.h + 10 }}>
                  {Math.round(selected.w)} × {Math.round(selected.h)}
                </div>
                {/* 選取時浮出的深色小工具列 */}
                <div className={s.contextBar} style={{ left: selected.x + selected.w / 2, top: selected.y - 52 }} onPointerDown={(e) => e.stopPropagation()}>
                  <span className={s.ctxSwatch} style={{ background: selected.fill === "transparent" ? "#fff" : selected.fill }} />
                  <button onClick={() => reorder(1)}>上移一層</button>
                  <button onClick={() => reorder(-1)}>下移一層</button>
                  <button onClick={duplicate}>複製</button>
                  <button onClick={remove} style={{ color: "#FF8A66" }}>刪除</button>
                </div>
              </>
            )}

            {comments.map((c) => (
              <div key={c.id} className={s.comment} style={{ left: c.x, top: c.y }} onPointerDown={(e) => e.stopPropagation()}>
                <span className="avatar" style={{ background: c.color, border: 0 }}>{c.who}</span>
                <div>
                  <b>{c.who === "M" ? "Mia" : "我"}</b>
                  <p>{c.text}</p>
                </div>
                <button aria-label="解決留言" className={s.resolve} onClick={() => setComments((all) => all.filter((x) => x.id !== c.id))}>✓</button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 左：圖層 + 素材庫 */}
      <div className="panel-left">
        <section aria-label="圖層" className="card" style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
          <div className="card-head">
            <h2 className="card-title">圖層</h2>
            <button className="icon-btn" aria-label="新增矩形" onClick={() => setTool("rect")}><Icon name="plus" size={16} /></button>
          </div>
          <div className="pill-row">
            {["首頁", "元件", "Mobile"].map((p) => (
              <button key={p} className="pill" aria-pressed={page === p} onClick={() => setPage(p)}>{p}</button>
            ))}
          </div>
          <div className="layer-list" role="listbox" aria-label="圖層清單">
            {[...shapes].reverse().map((sh) => (
              <button key={sh.id} role="option" className="layer-row" aria-selected={sel === sh.id} onClick={() => setSel(sh.id)}>
                <span className="layer-thumb"><Icon name={TYPE_ICON[sh.type]} size={14} color="#1C1B19" /></span>
                <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{sh.name}</span>
              </button>
            ))}
          </div>
        </section>
        <section aria-label="素材庫" className="card" style={{ padding: "14px 0 6px" }}>
          <h2 className="card-title" style={{ padding: "0 16px 12px" }}>素材庫</h2>
          <div className="swatches">
            {PALETTE.slice(0, 6).map((c) => (
              <button key={c} className="swatch" style={{ background: c, borderRadius: 12, width: 34, height: 34 }} aria-label={`套用顏色 ${c}`} onClick={() => selected && update(selected.id, { fill: c })} />
            ))}
          </div>
        </section>
      </div>

      {/* 縮放 */}
      <div className="float-pill card" style={{ left: "calc(50% - 50px)" }}>
        <button aria-label="縮小" onClick={() => setZoom((z) => Math.max(0.25, +(z - 0.1).toFixed(2)))}>－</button>
        <button onClick={() => { setZoom(fitZoom()); setPan({ x: 0, y: 0 }); }} title="重設縮放" style={{ color: "var(--ink)", minWidth: 52 }}>{Math.round(zoom * 100)}%</button>
        <button aria-label="放大" onClick={() => setZoom((z) => Math.min(3, +(z + 0.1).toFixed(2)))}>＋</button>
      </div>

      <MobileSheets left="圖層" right="屬性" />

      {/* 右：屬性 */}
      <aside aria-label="屬性" className="panel-right card">
        <h2 className="card-title" style={{ padding: "14px 16px 8px" }}>{selected ? selected.name : "畫布"}</h2>
        <div className="pill-row">
          <button className="pill" aria-pressed={tab === "style"} onClick={() => setTab("style")}>樣式</button>
          <button className="pill" aria-pressed={tab === "code"} onClick={() => setTab("code")}>程式碼</button>
        </div>

        {tab === "code" ? (
          <>
            <pre className={s.code}>{code}</pre>
            <div style={{ padding: "0 16px" }}>
              <button className="btn btn-coral" style={{ width: "100%" }} onClick={() => { navigator.clipboard?.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
                {copied ? "已複製 ✓" : "複製 Next.js 程式碼"}
              </button>
            </div>
          </>
        ) : selected ? (
          <>
            <div className="section-label">位置與尺寸</div>
            <div className="grid2">
              {(["x", "y", "w", "h"] as const).map((k) => (
                <label key={k} className="field">
                  <span>{{ x: "X", y: "Y", w: "寬", h: "高" }[k]}</span>
                  <input type="number" value={Math.round(selected[k])} onChange={(e) => update(selected.id, { [k]: Number(e.target.value) })} />
                </label>
              ))}
            </div>
            {selected.type !== "ellipse" && selected.type !== "text" && (
              <Slider label="圓角" value={selected.radius} min={0} max={Math.round(Math.min(selected.w, selected.h) / 2)} onChange={(v) => update(selected.id, { radius: v })} />
            )}
            <Slider label="不透明度" value={selected.opacity} min={0} max={100} display={`${selected.opacity}%`} onChange={(v) => update(selected.id, { opacity: v })} />
            <div className="section-label">{selected.type === "text" ? "文字顏色" : "填色"}</div>
            <div className="swatches">
              {PALETTE.map((c) => {
                const key = selected.type === "text" ? "color" : "fill";
                return (
                  <button key={c} className="swatch" aria-label={c} aria-pressed={selected[key] === c} style={{ background: c, border: c === "#FFFFFF" ? "1px solid var(--line)" : 0 }} onClick={() => update(selected.id, { [key]: c })} />
                );
              })}
              <label className="swatch" style={{ border: "1.5px dashed #CFC7BA", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--ink-2)", cursor: "pointer", position: "relative" }} aria-label="自訂顏色">
                +
                <input type="color" style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }} onChange={(e) => update(selected.id, selected.type === "text" ? { color: e.target.value } : { fill: e.target.value })} />
              </label>
            </div>
            {selected.text !== undefined && (
              <>
                <div className="section-label">文字</div>
                <div style={{ padding: "0 16px 8px" }}>
                  <textarea className={s.textField} value={selected.text} onChange={(e) => update(selected.id, { text: e.target.value })} rows={2} />
                </div>
                <Slider label="字級" value={selected.fontSize ?? 14} min={8} max={96} display={`${selected.fontSize ?? 14} px`} onChange={(v) => update(selected.id, { fontSize: v })} />
                <Toggle label="襯線字" checked={!!selected.serif} onChange={(v) => update(selected.id, { serif: v })} />
              </>
            )}
            <div className="section-label">效果</div>
            <Toggle label="柔和陰影" checked={selected.shadow} onChange={(v) => update(selected.id, { shadow: v })} />
          </>
        ) : (
          <p className="panel-empty">在畫布上點選一個物件來編輯它的屬性。<br />快捷鍵：V 選取、R 矩形、O 橢圓、T 文字、H 平移，Delete 刪除。</p>
        )}

        <div style={{ flex: 1 }} />
        {tab === "style" && (
          <div style={{ display: "flex", gap: 8, padding: "12px 16px 0" }}>
            <button className="btn">匯出</button>
            <button className="btn btn-coral" style={{ flex: 1 }} onClick={() => setTab("code")}>產生 Next.js 程式碼</button>
          </div>
        )}
      </aside>
    </main>
  );
}
