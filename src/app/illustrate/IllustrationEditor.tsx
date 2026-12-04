"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as RPE } from "react";
import { Avatars, Dock, MobileSheets, Slider, Toggle, Toolbar, TopBar, type Tool } from "@/components/Chrome";
import { Icon } from "@/components/Icon";
import { hexToRgb, hsvToHex, hexToHsv } from "./color";
import { DocTitle, STATUS_TEXT, type EditorProps } from "@/components/DocLoader";
import { isBlank } from "@/lib/useDocument";
import s from "./illustrate.module.css";

type ToolId = "brush" | "pencil" | "eraser" | "bucket" | "pipette" | "hand";
type Layer = { id: string; name: string; visible: boolean; opacity: number; blend: GlobalCompositeOperation; locked: boolean };
type Brush = { id: string; name: string; size: number; opacity: number; flow: number; soft: number };

const TOOLS: Tool<ToolId>[] = [
  { id: "brush", label: "筆刷 (B)", icon: "brush" },
  { id: "pencil", label: "鉛筆 (P)", icon: "pencil" },
  { id: "eraser", label: "橡皮擦 (E)", icon: "eraser" },
  { id: "bucket", label: "油漆桶 (G)", icon: "bucket" },
  { id: "pipette", label: "滴管 (I)", icon: "pipette" },
  { id: "hand", label: "平移 (H)", icon: "hand" },
];
const KEYS: Record<string, ToolId> = { b: "brush", p: "pencil", e: "eraser", g: "bucket", i: "pipette", h: "hand" };

const BRUSHES: Brush[] = [
  { id: "round", name: "圓頭筆", size: 14, opacity: 100, flow: 100, soft: 0 },
  { id: "pencil", name: "鉛筆", size: 3, opacity: 90, flow: 100, soft: 0 },
  { id: "water", name: "水彩", size: 36, opacity: 30, flow: 40, soft: 70 },
  { id: "air", name: "噴槍", size: 48, opacity: 15, flow: 25, soft: 100 },
  { id: "marker", name: "馬克筆", size: 20, opacity: 65, flow: 100, soft: 10 },
];
const RING = ["#2B2B2B", "#E8602C", "#FFD98A", "#FFF6EA", "#8FB9A8", "#557F63", "#BFE3F0", "#7A4A8C"];
const BLENDS: [GlobalCompositeOperation, string][] = [["source-over", "正常"], ["multiply", "色彩增值"], ["screen", "濾色"], ["overlay", "覆蓋"]];

const W = 1040;
const H = 1300;
const SCALE = 2; // 內部解析度 / 設計稿座標
/** 預設縮放：桌面 100%，手機縮到畫紙放得進螢幕 */
const fitZoom = () =>
  typeof window === "undefined" || window.innerWidth > 768
    ? 1
    : +Math.min(1, (window.innerWidth - 24) / (W / SCALE), (window.innerHeight - 300) / (H / SCALE)).toFixed(2);

let seq = 0;

type SavedLayer = Layer & { png: string };
export type IllustrationData = { width: number; height: number; layers: SavedLayer[] };

const SAMPLE_LAYERS: Layer[] = [
  { id: "sketch", name: "草稿", visible: true, opacity: 100, blend: "source-over", locked: false },
  { id: "fox", name: "角色", visible: true, opacity: 100, blend: "source-over", locked: false },
  { id: "bg", name: "背景", visible: true, opacity: 100, blend: "source-over", locked: true },
];
const BLANK_LAYERS: Layer[] = [
  { id: "l1", name: "圖層 1", visible: true, opacity: 100, blend: "source-over", locked: false },
  { id: "bg", name: "背景", visible: true, opacity: 100, blend: "source-over", locked: true },
];

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}

function paintScene(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.scale(SCALE, SCALE);
  const f = (d: string, c: string) => { ctx.fillStyle = c; ctx.fill(new Path2D(d)); };
  ctx.fillStyle = "#BFE3F0"; ctx.fillRect(0, 0, 520, 650);
  ctx.fillStyle = "#F6E3C4"; ctx.fillRect(0, 300, 520, 350);
  ctx.fillStyle = "#FFD98A"; ctx.beginPath(); ctx.arc(400, 120, 54, 0, Math.PI * 2); ctx.fill();
  f("M0 360 L120 220 L210 330 L300 200 L420 340 L520 260 L520 420 L0 420Z", "#8FB9A8");
  f("M0 420 C120 380 260 450 520 400 L520 650 L0 650Z", "#6E9E7E");
  f("M0 500 C160 460 340 540 520 490 L520 650 L0 650Z", "#557F63");
  ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineCap = "round";
  ctx.lineWidth = 14; ctx.stroke(new Path2D("M60 150 C90 140 120 150 140 140"));
  ctx.lineWidth = 10; ctx.stroke(new Path2D("M90 175 C130 168 160 178 190 170"));
  ctx.restore();
}

function paintFox(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.scale(SCALE, SCALE);
  ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.strokeStyle = "#2B2B2B";
  const fs = (d: string, c: string, w = 4) => { const p = new Path2D(d); ctx.fillStyle = c; ctx.fill(p); ctx.lineWidth = w; ctx.stroke(p); };
  ctx.fillStyle = "rgba(43,59,48,.25)"; ctx.beginPath(); ctx.ellipse(270, 560, 110, 18, 0, 0, Math.PI * 2); ctx.fill();
  fs("M190 540 C185 470 205 420 250 400 C300 380 345 420 350 470 C355 520 330 548 300 552 Z", "#E8602C");
  fs("M300 552 C340 560 400 540 420 500 C430 475 410 470 400 490 C385 515 350 525 330 520", "#E8602C");
  ctx.fillStyle = "#FFF6EA"; ctx.fill(new Path2D("M404 494 C412 480 424 478 422 494 C418 506 408 506 404 494Z"));
  fs("M230 330 C220 380 230 410 255 420 C290 430 320 410 322 370 C324 340 310 320 300 310 L292 260 L268 300 L250 296 L232 258 Z", "#E8602C");
  fs("M248 380 C260 405 300 405 312 380 C300 392 262 392 248 380Z", "#FFF6EA", 3);
  ctx.fillStyle = "#2B2B2B";
  ctx.beginPath(); ctx.arc(258, 350, 5, 0, Math.PI * 2); ctx.arc(300, 350, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fill(new Path2D("M276 372 l6 5 l6 -5z"));
  ctx.restore();
}

function floodFill(ctx: CanvasRenderingContext2D, x0: number, y0: number, hex: string, alpha: number) {
  const img = ctx.getImageData(0, 0, W, H);
  const d = img.data;
  const i0 = (y0 * W + x0) * 4;
  const target = [d[i0], d[i0 + 1], d[i0 + 2], d[i0 + 3]];
  const [r, g, b] = hexToRgb(hex);
  const a = Math.round(alpha * 255);
  if (target[0] === r && target[1] === g && target[2] === b && target[3] === a) return;
  const tol = 32;
  const match = (i: number) =>
    Math.abs(d[i] - target[0]) <= tol && Math.abs(d[i + 1] - target[1]) <= tol &&
    Math.abs(d[i + 2] - target[2]) <= tol && Math.abs(d[i + 3] - target[3]) <= tol;
  const seen = new Uint8Array(W * H);
  const stack = [x0, y0];
  while (stack.length) {
    const y = stack.pop()!, x = stack.pop()!;
    let lx = x;
    while (lx >= 0 && !seen[y * W + lx] && match((y * W + lx) * 4)) lx--;
    lx++;
    let up = false, down = false;
    for (let cx = lx; cx < W; cx++) {
      const p = y * W + cx;
      if (seen[p] || !match(p * 4)) break;
      seen[p] = 1;
      d[p * 4] = r; d[p * 4 + 1] = g; d[p * 4 + 2] = b; d[p * 4 + 3] = a;
      if (y > 0) { const q = p - W; const m = !seen[q] && match(q * 4); if (m && !up) stack.push(cx, y - 1); up = m; }
      if (y < H - 1) { const q = p + W; const m = !seen[q] && match(q * 4); if (m && !down) stack.push(cx, y + 1); down = m; }
    }
  }
  ctx.putImageData(img, 0, 0);
}

export default function IllustrationEditor({ doc, status, save }: EditorProps<IllustrationData>) {
  const saved = isBlank(doc.data) ? null : (doc.data as IllustrationData | null);
  const [layers, setLayers] = useState<Layer[]>(() =>
    saved ? saved.layers.map((l) => ({ id: l.id, name: l.name, visible: l.visible, opacity: l.opacity, blend: l.blend, locked: l.locked })) : isBlank(doc.data) ? BLANK_LAYERS : SAMPLE_LAYERS,
  );
  const [active, setActive] = useState(() => layers[0].id);
  const [name, setName] = useState(doc.name);
  const [tool, setTool] = useState<ToolId>("brush");
  const [brushId, setBrushId] = useState("round");
  const [brush, setBrush] = useState<Brush>(BRUSHES[0]);
  const [smooth, setSmooth] = useState(30);
  const [pressure, setPressure] = useState(true);
  const [color, setColor] = useState("#E8602C");
  const [recent, setRecent] = useState<string[]>(RING);
  const [zoom, setZoom] = useState(fitZoom);
  const [rot, setRot] = useState(0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const [undoN, setUndoN] = useState(0);
  const [redoN, setRedoN] = useState(0);

  const canvases = useRef<Record<string, HTMLCanvasElement | null>>({});
  const undo = useRef<{ id: string; img: ImageData }[]>([]);
  const redo = useRef<{ id: string; img: ImageData }[]>([]);
  const stroke = useRef<{ pts: { x: number; y: number; p: number }[]; ctx: CanvasRenderingContext2D; buf: HTMLCanvasElement; before: ImageData } | null>(null);
  const panDrag = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);
  const painted = useRef(false);

  const activeLayer = layers.find((l) => l.id === active)!;
  const ctxOf = (id: string) => canvases.current[id]?.getContext("2d", { willReadFrequently: true }) ?? null;

  // 自動儲存：停筆 0.7 秒後把每個圖層存成 PNG，另外產生縮圖
  const layersRef = useRef(layers);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const markDirty = useCallback(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      const ls = layersRef.current;
      const data: IllustrationData = {
        width: W,
        height: H,
        layers: ls.map((l) => ({ ...l, png: canvases.current[l.id]?.toDataURL("image/png") ?? "" })),
      };
      const th = document.createElement("canvas");
      th.width = 288; th.height = Math.round((288 * H) / W);
      const o = th.getContext("2d")!;
      o.fillStyle = "#fff"; o.fillRect(0, 0, th.width, th.height);
      [...ls].reverse().forEach((l) => {
        const c = canvases.current[l.id];
        if (!l.visible || !c) return;
        o.globalAlpha = l.opacity / 100;
        o.globalCompositeOperation = l.blend;
        o.drawImage(c, 0, 0, th.width, th.height);
      });
      save({ data, thumbnail: th.toDataURL("image/jpeg", 0.8) });
    }, 700);
  }, [save]);
  useEffect(() => () => { if (saveTimer.current) clearTimeout(saveTimer.current); }, []);

  // 圖層設定（名稱、顯示、混合模式…）改變時也要存
  const layersLoaded = useRef(false);
  useEffect(() => {
    layersRef.current = layers;
    if (layersLoaded.current) markDirty();
  }, [layers, markDirty]);

  // 初始畫面：從資料庫還原圖層，或畫出範例 / 空白畫布
  useEffect(() => {
    if (painted.current) return;
    painted.current = true;
    (async () => {
      if (saved) {
        for (const l of saved.layers) {
          const ctx = ctxOf(l.id);
          if (ctx && l.png) ctx.drawImage(await loadImage(l.png), 0, 0);
        }
      } else if (isBlank(doc.data)) {
        const bg = ctxOf("bg")!;
        bg.fillStyle = "#FFFFFF";
        bg.fillRect(0, 0, W, H);
        markDirty();
      } else {
        paintScene(ctxOf("bg")!);
        paintFox(ctxOf("fox")!);
        markDirty();
      }
      layersLoaded.current = true;
    })();
    // 只在第一次掛載時執行
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pushUndo = (id: string, img: ImageData) => {
    markDirty();
    undo.current.push({ id, img });
    if (undo.current.length > 40) undo.current.shift();
    redo.current = [];
    setUndoN(undo.current.length); setRedoN(0);
  };
  const doUndo = useCallback((from: typeof undo, to: typeof undo) => {
    const item = from.current.pop();
    if (!item) return;
    const ctx = canvases.current[item.id]?.getContext("2d");
    if (!ctx) return;
    to.current.push({ id: item.id, img: ctx.getImageData(0, 0, W, H) });
    ctx.putImageData(item.img, 0, 0);
    setUndoN(undo.current.length); setRedoN(redo.current.length);
    markDirty();
  }, [markDirty]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === "INPUT") return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) doUndo(redo, undo); else doUndo(undo, redo);
        return;
      }
      if (e.metaKey || e.ctrlKey) return;
      if (e.key === "[") setBrush((b) => ({ ...b, size: Math.max(1, b.size - 2) }));
      if (e.key === "]") setBrush((b) => ({ ...b, size: Math.min(200, b.size + 2) }));
      const t = KEYS[e.key.toLowerCase()];
      if (t) setTool(t);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doUndo]);

  const toCanvas = (e: { clientX: number; clientY: number }) => {
    const el = canvases.current[active]!;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const a = (-rot * Math.PI) / 180;
    const dx = e.clientX - cx, dy = e.clientY - cy;
    const ux = dx * Math.cos(a) - dy * Math.sin(a);
    const uy = dx * Math.sin(a) + dy * Math.cos(a);
    const k = SCALE / zoom;
    return { x: W / 2 + ux * k, y: H / 2 + uy * k };
  };

  const pickColor = (x: number, y: number) => {
    const tmp = document.createElement("canvas");
    tmp.width = 1; tmp.height = 1;
    const t = tmp.getContext("2d")!;
    [...layers].reverse().forEach((l) => {
      if (!l.visible) return;
      t.globalAlpha = l.opacity / 100;
      t.globalCompositeOperation = l.blend;
      t.drawImage(canvases.current[l.id]!, x, y, 1, 1, 0, 0, 1, 1);
    });
    const [r, g, b] = t.getImageData(0, 0, 1, 1).data;
    return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
  };

  const applyColor = (c: string) => {
    setColor(c);
    setRecent((r) => [c, ...r.filter((x) => x !== c)].slice(0, 8));
  };

  // 以緩衝畫布重畫整筆，確保同一筆內透明度一致
  const renderStroke = () => {
    const st = stroke.current;
    if (!st) return;
    const b = st.buf.getContext("2d")!;
    b.clearRect(0, 0, W, H);
    const isEraser = tool === "eraser";
    b.lineCap = "round";
    b.lineJoin = "round";
    b.strokeStyle = isEraser ? "#000" : color;
    b.fillStyle = b.strokeStyle;
    const soft = tool === "pencil" ? 0 : brush.soft;
    b.shadowColor = soft ? (b.strokeStyle as string) : "transparent";
    const baseSize = (tool === "pencil" ? Math.min(brush.size, 4) : brush.size) * SCALE;
    b.shadowBlur = (soft / 100) * baseSize * 0.8;
    b.globalAlpha = brush.flow / 100;
    const pts = st.pts;
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1], p1 = pts[i];
      const pr = pressure ? 0.25 + 0.75 * p1.p : 1;
      b.lineWidth = Math.max(1, baseSize * pr * (soft ? 0.6 : 1));
      b.beginPath();
      if (i >= 2) {
        const pm = pts[i - 2];
        b.moveTo((pm.x + p0.x) / 2, (pm.y + p0.y) / 2);
        b.quadraticCurveTo(p0.x, p0.y, (p0.x + p1.x) / 2, (p0.y + p1.y) / 2);
      } else {
        b.moveTo(p0.x, p0.y);
        b.lineTo(p1.x, p1.y);
      }
      b.stroke();
    }
    if (pts.length === 1) {
      b.beginPath();
      b.arc(pts[0].x, pts[0].y, Math.max(0.5, baseSize / 2), 0, Math.PI * 2);
      b.fill();
    }
    const ctx = st.ctx;
    ctx.putImageData(st.before, 0, 0);
    ctx.save();
    ctx.globalAlpha = isEraser ? 1 : brush.opacity / 100;
    ctx.globalCompositeOperation = isEraser ? "destination-out" : "source-over";
    ctx.drawImage(st.buf, 0, 0);
    ctx.restore();
  };

  const onDown = (e: RPE) => {
    if (e.button !== 0) return;
    if (tool === "hand" || e.altKey) {
      panDrag.current = { sx: e.clientX, sy: e.clientY, ox: pan.x, oy: pan.y };
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      return;
    }
    const p = toCanvas(e);
    if (p.x < 0 || p.y < 0 || p.x >= W || p.y >= H) return;
    if (tool === "pipette") { applyColor(pickColor(Math.floor(p.x), Math.floor(p.y))); return; }
    const ctx = ctxOf(active);
    if (!ctx || activeLayer.locked || !activeLayer.visible) return;
    const before = ctx.getImageData(0, 0, W, H);
    if (tool === "bucket") {
      pushUndo(active, before);
      floodFill(ctx, Math.floor(p.x), Math.floor(p.y), color, brush.opacity / 100);
      return;
    }
    const buf = document.createElement("canvas");
    buf.width = W; buf.height = H;
    stroke.current = { pts: [{ ...p, p: e.pressure || 0.5 }], ctx, buf, before };
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    renderStroke();
  };

  const onMoveP = (e: RPE) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setCursor({ x: e.clientX - r.left, y: e.clientY - r.top });
    if (panDrag.current) {
      const d = panDrag.current;
      setPan({ x: d.ox + e.clientX - d.sx, y: d.oy + e.clientY - d.sy });
      return;
    }
    const st = stroke.current;
    if (!st) return;
    const events = e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent];
    for (const ev of events) {
      const p = toCanvas(ev);
      const last = st.pts[st.pts.length - 1];
      const k = smooth / 100 * 0.85;
      st.pts.push({ x: last.x + (p.x - last.x) * (1 - k), y: last.y + (p.y - last.y) * (1 - k), p: ev.pressure || 0.5 });
    }
    renderStroke();
  };

  const onUpP = () => {
    panDrag.current = null;
    const st = stroke.current;
    if (!st) return;
    stroke.current = null;
    pushUndo(active, st.before);
  };

  const pickBrush = (b: Brush) => {
    setBrushId(b.id);
    setBrush(b);
    if (tool !== "brush") setTool("brush");
  };

  const addLayer = () => {
    const id = `l${Date.now().toString(36)}${++seq}`;
    setLayers((ls) => [{ id, name: `圖層 ${ls.length}`, visible: true, opacity: 100, blend: "source-over", locked: false }, ...ls]);
    setActive(id);
  };
  const patchLayer = (id: string, p: Partial<Layer>) => setLayers((ls) => ls.map((l) => (l.id === id ? { ...l, ...p } : l)));
  const deleteLayer = () => {
    if (layers.length <= 1) return;
    const rest = layers.filter((l) => l.id !== active);
    setLayers(rest);
    setActive(rest[0].id);
  };

  const exportPNG = () => {
    const out = document.createElement("canvas");
    out.width = W; out.height = H;
    const o = out.getContext("2d")!;
    [...layers].reverse().forEach((l) => {
      if (!l.visible) return;
      o.globalAlpha = l.opacity / 100;
      o.globalCompositeOperation = l.blend;
      o.drawImage(canvases.current[l.id]!, 0, 0);
    });
    const a = document.createElement("a");
    a.download = `${name}.png`;
    a.href = out.toDataURL("image/png");
    a.click();
  };

  const [hsv, setHsvState] = useState(() => hexToHsv("#E8602C"));
  const [hsvFor, setHsvFor] = useState(color);
  if (hsvFor !== color) {
    // 顏色由外部改變（色環、滴管、色碼）時同步色相環
    setHsvFor(color);
    setHsvState(hexToHsv(color));
  }
  const setHsv = (h: number, sat: number, v: number) => {
    const hex = hsvToHex(h, sat, v);
    setHsvState([h, sat, v]);
    setHsvFor(hex);
    setColor(hex);
  };
  const hueDrag = (e: RPE) => {
    if (e.buttons !== 1 && e.type !== "pointerdown") return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const a = Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2));
    setHsv(((a * 180) / Math.PI + 90 + 360) % 360, hsv[1], hsv[2]);
  };
  const svDrag = (e: RPE) => {
    e.stopPropagation();
    if (e.buttons !== 1 && e.type !== "pointerdown") return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    setHsv(hsv[0], x, 1 - y);
  };

  const dispSize = brush.size * zoom;
  const showCursor = cursor && (tool === "brush" || tool === "eraser" || tool === "pencil");

  return (
    <main className="workspace">
      <Dock />
      <TopBar
        title={<DocTitle name={name} onRename={(n) => { setName(n); save({ name: n }); }} />}
        meta={`${W} × ${H} · ${STATUS_TEXT[status]}`}
        dot="var(--coral)"
        center={<Toolbar label="繪圖工具" tools={TOOLS} active={tool} onChange={setTool} />}
        right={
          <>
            <Avatars people={[["A", "#3D4BE0"], ["M", "#FF5B2E"]]} />
            <button className="btn" onClick={exportPNG}>匯出 PNG</button>
            <button className="btn btn-dark">分享</button>
          </>
        }
      />

      <div
        className={s.stage}
        style={{ cursor: tool === "hand" ? "grab" : tool === "pipette" || tool === "bucket" ? "crosshair" : "none" }}
        onPointerDown={onDown}
        onPointerMove={onMoveP}
        onPointerUp={onUpP}
        onPointerLeave={() => setCursor(null)}
        onWheel={(e) => {
          if (e.ctrlKey || e.metaKey) setZoom((z) => Math.min(4, Math.max(0.25, z - e.deltaY * 0.002)));
          else setPan((p) => ({ x: p.x - e.deltaX, y: p.y - e.deltaY }));
        }}
      >
        <div
          className={s.paper}
          style={{
            width: W / SCALE,
            height: H / SCALE,
            transform: `translate(calc(-50% + ${pan.x}px), calc(-50% + ${pan.y}px)) scale(${zoom}) rotate(${rot}deg)`,
          }}
        >
          {[...layers].reverse().map((l) => (
            <canvas
              key={l.id}
              ref={(el) => { canvases.current[l.id] = el; }}
              width={W}
              height={H}
              className={s.layer}
              style={{ opacity: l.visible ? l.opacity / 100 : 0, mixBlendMode: l.blend === "source-over" ? "normal" : (l.blend as React.CSSProperties["mixBlendMode"]) }}
            />
          ))}
        </div>
        {showCursor && (
          <span className={s.cursor} style={{ left: cursor.x, top: cursor.y, width: dispSize, height: dispSize }} />
        )}
      </div>

      {/* 左：圖層 + 筆刷庫 */}
      <div className="panel-left">
        <section aria-label="圖層" className="card">
          <div className="card-head">
            <h2 className="card-title">圖層</h2>
            <button className="icon-btn" aria-label="刪除圖層" onClick={deleteLayer}><Icon name="trash" size={15} /></button>
            <button className="icon-btn" aria-label="新增圖層" onClick={addLayer}><Icon name="plus" size={16} /></button>
          </div>
          <div className="pill-row">
            <select className={s.select} value={activeLayer.blend} onChange={(e) => patchLayer(active, { blend: e.target.value as GlobalCompositeOperation })} aria-label="混合模式">
              {BLENDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <label className={s.opacityPill}>
              不透明
              <input type="number" min={0} max={100} value={activeLayer.opacity} onChange={(e) => patchLayer(active, { opacity: Math.min(100, Math.max(0, Number(e.target.value))) })} />%
            </label>
          </div>
          <div className="layer-list" role="listbox" aria-label="圖層清單" style={{ maxHeight: 230 }}>
            {layers.map((l) => (
              <div key={l.id} role="option" aria-selected={active === l.id} className="layer-row" style={{ minHeight: 52 }} onClick={() => setActive(l.id)} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && setActive(l.id)}>
                <span className={s.layerThumb} style={{ boxShadow: active === l.id ? "0 0 0 2px var(--coral)" : "0 0 0 1px var(--line)" }}>
                  <span style={{ background: l.id === "bg" ? "#9FD3E8" : l.id === "fox" ? "#E8602C" : "#2B2B2B" }} />
                </span>
                <span style={{ flex: 1 }}>
                  <span style={{ display: "block", fontWeight: 500 }}>{l.name}</span>
                  <span style={{ display: "block", fontSize: 10, color: "var(--ink-3)" }}>{BLENDS.find((b) => b[0] === l.blend)?.[1]} · {l.opacity}%{l.locked ? " · 鎖定" : ""}</span>
                </span>
                <button className="icon-btn" aria-label={l.locked ? "解除鎖定" : "鎖定"} onClick={(e) => { e.stopPropagation(); patchLayer(l.id, { locked: !l.locked }); }} style={{ fontSize: 13 }}>{l.locked ? "鎖" : "○"}</button>
                <button className="icon-btn" aria-label={l.visible ? "隱藏圖層" : "顯示圖層"} onClick={(e) => { e.stopPropagation(); patchLayer(l.id, { visible: !l.visible }); }}>
                  <Icon name={l.visible ? "eye" : "eyeOff"} size={15} />
                </button>
              </div>
            ))}
          </div>
        </section>
        <section aria-label="筆刷庫" className="card" style={{ flex: 1, minHeight: 0, overflow: "auto" }}>
          <div className="card-head"><h2 className="card-title">筆刷庫</h2></div>
          <div style={{ display: "flex", flexDirection: "column", gap: 4, padding: "0 8px 8px" }}>
            {BRUSHES.map((b) => (
              <button key={b.id} className="layer-row" aria-pressed={brushId === b.id && tool === "brush"} onClick={() => pickBrush(b)} style={{ minHeight: 46 }}>
                <span style={{ width: 56, fontWeight: 500 }}>{b.name}</span>
                <svg width="150" height="28" viewBox="0 0 160 30" fill="none" aria-hidden="true">
                  <path d="M6 20 C30 4 60 30 90 12 C110 2 130 16 154 9" stroke="#1C1B19" strokeWidth={Math.max(2, Math.min(14, b.size / 3))} strokeLinecap="round" opacity={b.opacity / 100} style={{ filter: b.soft ? `blur(${b.soft / 40}px)` : undefined }} />
                </svg>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* 快速色環 */}
      <div aria-label="快速色環" className={s.ring}>
        {recent.map((c, i) => {
          const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
          return (
            <button key={c + i} className={s.ringDot} aria-label={`使用 ${c}`} onClick={() => setColor(c)}
              style={{ left: 72 + Math.cos(a) * 50 - 11, top: 72 + Math.sin(a) * 50 - 11, background: c }} />
          );
        })}
        <span className={s.ringCenter} style={{ background: color }} />
      </div>

      {/* 底部：復原 / 重做 / 旋轉 / 縮放 */}
      <div className="float-pill card" style={{ left: "calc(50% - 150px)" }}>
        <button disabled={!undoN} onClick={() => doUndo(undo, redo)}>↶ 復原</button>
        <button disabled={!redoN} onClick={() => doUndo(redo, undo)}>↷ 重做</button>
        <span className="sep" />
        <button onClick={() => setRot((r) => (r + 15) % 360)} title="點一下轉 15°">⟲ 旋轉 {rot}°</button>
        <span className="sep" />
        <button aria-label="縮小" onClick={() => setZoom((z) => Math.max(0.25, +(z - 0.1).toFixed(2)))}>－</button>
        <button style={{ color: "var(--ink)" }} onClick={() => { setZoom(fitZoom()); setPan({ x: 0, y: 0 }); setRot(0); }} title="重設檢視">{Math.round(zoom * 100)}%</button>
        <button aria-label="放大" onClick={() => setZoom((z) => Math.min(4, +(z + 0.1).toFixed(2)))}>＋</button>
      </div>

      <MobileSheets left="圖層" right="筆刷與顏色" />

      {/* 右：筆刷與顏色 */}
      <aside aria-label="筆刷與顏色" className="panel-right card">
        <h2 className="card-title" style={{ padding: "14px 16px 10px" }}>{tool === "eraser" ? "橡皮擦" : tool === "pencil" ? "鉛筆" : BRUSHES.find((b) => b.id === brushId)?.name}</h2>
        <div className={s.preview}>
          <svg width="230" height="40" viewBox="0 0 230 40" fill="none" aria-hidden="true">
            <path d="M8 28 C50 4 90 40 130 18 C160 4 190 22 222 12" stroke={tool === "eraser" ? "#CFC7BA" : color} strokeWidth={Math.max(1, Math.min(24, brush.size / 1.5))} strokeLinecap="round" opacity={brush.opacity / 100} style={{ filter: brush.soft ? `blur(${brush.soft / 30}px)` : undefined }} />
          </svg>
        </div>
        <Slider label="大小" value={brush.size} min={1} max={120} display={`${brush.size} px`} onChange={(v) => setBrush({ ...brush, size: v })} />
        <Slider label="不透明度" value={brush.opacity} min={1} max={100} display={`${brush.opacity}%`} onChange={(v) => setBrush({ ...brush, opacity: v })} />
        <Slider label="流量" value={brush.flow} min={1} max={100} display={`${brush.flow}%`} onChange={(v) => setBrush({ ...brush, flow: v })} />
        <Slider label="平滑" value={smooth} min={0} max={100} display={`${smooth}%`} onChange={setSmooth} />
        <Toggle label="壓感（繪圖板 / Apple Pencil）" checked={pressure} onChange={setPressure} />
        <div className="divider" />
        <h2 className="card-title" style={{ padding: "10px 16px" }}>顏色</h2>
        <div className={s.wheel} onPointerDown={(e) => { (e.currentTarget as Element).setPointerCapture(e.pointerId); hueDrag(e); }} onPointerMove={hueDrag} role="group" aria-label="色相環">
          <span className={s.wheelHole} />
          <div
            className={s.sv}
            style={{ background: `linear-gradient(to bottom, transparent, #000), linear-gradient(to right, #fff, ${hsvToHex(hsv[0], 1, 1)})` }}
            onPointerDown={(e) => { (e.currentTarget as Element).setPointerCapture(e.pointerId); svDrag(e); }}
            onPointerMove={svDrag}
          >
            <span className={s.svKnob} style={{ left: `${hsv[1] * 100}%`, top: `${(1 - hsv[2]) * 100}%`, background: color }} />
          </div>
          <span className={s.hueKnob} style={{ transform: `rotate(${hsv[0]}deg) translateY(-75px)` }} />
        </div>
        <div style={{ display: "flex", gap: 8, padding: "0 16px 12px" }}>
          <label className="field" style={{ flex: 1 }}>
            <span>#</span>
            <input value={color.slice(1)} onChange={(e) => /^[0-9a-fA-F]{6}$/.test(e.target.value) && applyColor("#" + e.target.value.toUpperCase())} maxLength={6} aria-label="色碼" />
          </label>
          <button className="btn" style={{ padding: "0 12px" }} onClick={() => applyColor(color)}>收藏</button>
        </div>
      </aside>
    </main>
  );
}
