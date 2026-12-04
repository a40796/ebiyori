"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { Avatars, Dock, MobileSheets, Slider, Toggle, Toolbar, TopBar, type Tool } from "@/components/Chrome";
import { Icon, type IconName } from "@/components/Icon";
import { MATS, type MatPreset, type Obj, type Prim, type TMode, type Vec3 } from "./types";
import { DocTitle, STATUS_TEXT, type EditorProps } from "@/components/DocLoader";
import { isBlank } from "@/lib/useDocument";
import s from "./three.module.css";

export type SceneData = { objects: Obj[] };

const Viewport = dynamic(() => import("./Viewport"), {
  ssr: false,
  loading: () => <div className={s.loading}>正在準備攝影棚…</div>,
});

type ToolId = TMode | Prim;
const TOOLS: Tool<ToolId>[] = [
  { id: "select", label: "選取 (Q)", icon: "cursor" },
  { id: "translate", label: "移動 (W)", icon: "move" },
  { id: "rotate", label: "旋轉 (E)", icon: "rotate" },
  { id: "scale", label: "縮放 (R)", icon: "scale" },
  { id: "box", label: "新增立方體", icon: "cube", gapBefore: true },
  { id: "sphere", label: "新增球體", icon: "sphere" },
  { id: "cylinder", label: "新增圓柱", icon: "cyl" },
  { id: "torus", label: "新增圓環", icon: "torus" },
];
const PRIM_INFO: Record<Prim, { label: string; icon: IconName }> = {
  box: { label: "立方體", icon: "cube" },
  sphere: { label: "球體", icon: "sphere" },
  cylinder: { label: "圓柱", icon: "cyl" },
  plane: { label: "平面", icon: "plane" },
  torus: { label: "圓環", icon: "torus" },
};
const COLORS = ["#3D4BE0", "#FF5B2E", "#0FA58A", "#FFC53D", "#F3EFE8", "#1C1B19", "#C9D2FF", "#E8602C"];

let seq = 10;
const mk = (p: Partial<Obj> & Pick<Obj, "id" | "name" | "type">): Obj => ({
  position: [0, 0.5, 0], rotation: [0, 0, 0], scale: [1, 1, 1], color: "#3D4BE0", mat: "plastic",
  metalness: MATS.plastic.metalness, roughness: MATS.plastic.roughness, castShadow: true, visible: true, ...p,
});

const INITIAL: Obj[] = [
  mk({ id: "o1", name: "產品模型", type: "box", position: [0, 0.6, 0], rotation: [0, 45, 0], scale: [1.2, 1.2, 1.2] }),
  mk({ id: "o2", name: "球體", type: "sphere", position: [1.9, 0.5, 0.4], color: "#0FA58A", mat: "glass", metalness: 0, roughness: 0.05 }),
  mk({ id: "o3", name: "圓柱", type: "cylinder", position: [-1.9, 0.5, 0.3], scale: [0.8, 1, 0.8], color: "#FF5B2E", mat: "plastic" }),
  mk({ id: "o4", name: "圓環", type: "torus", position: [0.6, 0.18, 1.8], rotation: [90, 0, 0], color: "#FFC53D", mat: "metal", metalness: 0.95, roughness: 0.25 }),
];

/** 從 3D 視窗擷取縮圖 */
function sceneThumb(): string | undefined {
  const c = document.querySelector<HTMLCanvasElement>("[data-viewport] canvas");
  if (!c || !c.width) return undefined;
  const th = document.createElement("canvas");
  th.width = 320; th.height = Math.round((320 * c.height) / c.width);
  const o = th.getContext("2d")!;
  const g = o.createLinearGradient(0, 0, 0, th.height);
  g.addColorStop(0, "#EDE7DD"); g.addColorStop(1, "#D6CDBF");
  o.fillStyle = g; o.fillRect(0, 0, th.width, th.height);
  // 視窗還沒畫出東西（例如分頁在背景）時不更新縮圖
  const probe = document.createElement("canvas");
  probe.width = 32; probe.height = 32;
  const pc = probe.getContext("2d")!;
  pc.drawImage(c, 0, 0, 32, 32);
  const px = pc.getImageData(0, 0, 32, 32).data;
  let drawn = false;
  for (let i = 3; i < px.length; i += 4) if (px[i] > 0) { drawn = true; break; }
  if (!drawn) return undefined;
  o.drawImage(c, 0, 0, th.width, th.height);
  return th.toDataURL("image/jpeg", 0.8);
}

export default function ThreeEditor({ doc, status, save }: EditorProps<SceneData>) {
  const [objects, setObjects] = useState<Obj[]>(() =>
    isBlank(doc.data) ? [] : ((doc.data as SceneData | null)?.objects ?? INITIAL),
  );
  const [name, setName] = useState(doc.name);

  // 物件一有變動就自動儲存，並等畫面更新後擷取縮圖
  const firstSave = useRef(doc.data !== null);
  useEffect(() => {
    if (firstSave.current) { firstSave.current = false; return; }
    const t = setTimeout(() => save({ data: { objects }, thumbnail: sceneThumb() }), 900);
    return () => clearTimeout(t);
  }, [objects, save]);
  const [sel, setSel] = useState<string | null>("o1");
  const [mode, setMode] = useState<TMode>("translate");
  const [wire, setWire] = useState(false);
  const [ortho, setOrtho] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [frame, setFrame] = useState(24);
  const [tab, setTab] = useState<"object" | "scene">("object");

  const selected = objects.find((o) => o.id === sel) ?? null;
  const update = (id: string, p: Partial<Obj>) => setObjects((all) => all.map((o) => (o.id === id ? { ...o, ...p } : o)));

  const add = (type: Prim) => {
    const id = `o${Date.now().toString(36)}${++seq}`;
    const n = objects.filter((o) => o.type === type).length + 1;
    const o = mk({
      id, type, name: `${PRIM_INFO[type].label} ${n}`,
      position: [Math.round((Math.random() * 3 - 1.5) * 10) / 10, type === "plane" ? 0.02 : 0.5, Math.round((Math.random() * 2 - 0.5) * 10) / 10],
      color: COLORS[seq % COLORS.length],
    });
    setObjects((all) => [...all, o]);
    setSel(id);
    setMode("translate");
  };
  const remove = () => {
    if (!sel) return;
    setObjects((all) => all.filter((o) => o.id !== sel));
    setSel(null);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === "INPUT" || e.metaKey || e.ctrlKey) return;
      const m: Record<string, TMode> = { q: "select", w: "translate", e: "rotate", r: "scale" };
      if (m[e.key.toLowerCase()]) setMode(m[e.key.toLowerCase()]);
      if ((e.key === "Delete" || e.key === "Backspace") && sel) { setObjects((all) => all.filter((o) => o.id !== sel)); setSel(null); }
      if (e.key === " ") { e.preventDefault(); setPlaying((p) => !p); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sel]);

  const onTool = (id: ToolId) => {
    if (id === "select" || id === "translate" || id === "rotate" || id === "scale") setMode(id);
    else add(id);
  };

  const setVec = (key: "position" | "rotation" | "scale", i: number, v: number) => {
    if (!selected) return;
    const next = [...selected[key]] as Vec3;
    next[i] = v;
    update(selected.id, { [key]: next });
  };

  const exportGLB = async () => {
    // 匯出目前場景為 .glb（以簡易場景重建，避免依賴畫布內部狀態）
    const THREE = await import("three");
    const { GLTFExporter } = await import("three/examples/jsm/exporters/GLTFExporter.js");
    const scene = new THREE.Scene();
    for (const o of objects) {
      const geo =
        o.type === "sphere" ? new THREE.SphereGeometry(0.5, 48, 32) :
        o.type === "cylinder" ? new THREE.CylinderGeometry(0.5, 0.5, 1, 48) :
        o.type === "plane" ? new THREE.BoxGeometry(1.4, 0.04, 1.4) :
        o.type === "torus" ? new THREE.TorusGeometry(0.4, 0.16, 24, 64) : new THREE.BoxGeometry(1, 1, 1);
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: o.color, metalness: o.metalness, roughness: o.roughness }));
      mesh.name = o.name;
      mesh.position.set(...o.position);
      mesh.rotation.set(...(o.rotation.map((r) => (r * Math.PI) / 180) as Vec3));
      mesh.scale.set(...o.scale);
      scene.add(mesh);
    }
    new GLTFExporter().parse(scene, (glb) => {
      const blob = new Blob([glb as ArrayBuffer], { type: "model/gltf-binary" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${name}.glb`;
      a.click();
    }, (err) => console.error(err), { binary: true });
  };

  return (
    <main className="workspace">
      <Dock />
      <TopBar
        title={<DocTitle name={name} onRename={(n) => { setName(n); save({ name: n }); }} />}
        meta={STATUS_TEXT[status]}
        dot="var(--teal)"
        center={<Toolbar label="3D 工具" tools={TOOLS} active={mode} onChange={onTool} />}
        right={
          <>
            <Avatars people={[["A", "#3D4BE0"], ["K", "#0FA58A"]]} />
            <button className="btn btn-dark">分享</button>
          </>
        }
      />

      {/* 左：場景大綱 + 新增物件 */}
      <div className="panel-left">
        <section aria-label="場景大綱" className="card" style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
          <div className="card-head">
            <h2 className="card-title">場景大綱</h2>
            <button className="icon-btn" aria-label="刪除物件" onClick={remove}><Icon name="trash" size={15} /></button>
          </div>
          <div className="layer-list" role="listbox" aria-label="物件清單">
            <div className="layer-row" style={{ color: "var(--ink-2)" }}>
              <span className="layer-thumb"><Icon name="layers" size={14} /></span>Scene
            </div>
            {[["主攝影機", "camera"], ["方向光", "sun"]].map(([n, i]) => (
              <div key={n} className="layer-row" style={{ paddingLeft: 22, color: "var(--ink-2)" }}>
                <span className="layer-thumb"><Icon name={i as IconName} size={14} /></span>{n}
              </div>
            ))}
            {objects.map((o) => (
              <div key={o.id} role="option" tabIndex={0} aria-selected={sel === o.id} className="layer-row" style={{ paddingLeft: 22, cursor: "pointer" }} onClick={() => setSel(o.id)} onKeyDown={(e) => e.key === "Enter" && setSel(o.id)}>
                <span className="layer-thumb"><Icon name={PRIM_INFO[o.type].icon} size={14} color="#1C1B19" /></span>
                <span style={{ flex: 1, opacity: o.visible ? 1 : 0.45 }}>{o.name}</span>
                <button className="icon-btn" aria-label={o.visible ? "隱藏" : "顯示"} onClick={(e) => { e.stopPropagation(); update(o.id, { visible: !o.visible }); }}>
                  <Icon name={o.visible ? "eye" : "eyeOff"} size={14} />
                </button>
              </div>
            ))}
          </div>
        </section>
        <section aria-label="新增物件" className="card" style={{ padding: "14px 16px 16px" }}>
          <h2 className="card-title" style={{ marginBottom: 12 }}>新增物件</h2>
          <div className={s.prims}>
            {(Object.keys(PRIM_INFO) as Prim[]).map((p) => (
              <button key={p} onClick={() => add(p)}>
                <Icon name={PRIM_INFO[p].icon} size={22} color="#1C1B19" />
                {PRIM_INFO[p].label}
              </button>
            ))}
          </div>
          <p className={s.hint}>拖曳旋轉視角、滾輪縮放，W / E / R 切換移動、旋轉、縮放</p>
        </section>
      </div>

      {/* 中：暖色攝影棚視窗 */}
      <section aria-label="3D 視窗" className={s.viewport} data-viewport>
        <Viewport
          objects={objects}
          sel={sel}
          mode={mode}
          wire={wire}
          ortho={ortho}
          playing={playing}
          frame={frame}
          setFrame={setFrame}
          onSelect={setSel}
          onTransform={(id, p) => update(id, p)}
        />
        <div className={s.viewPills}>
          <button className="pill" aria-pressed={!ortho} onClick={() => setOrtho(false)}>透視</button>
          <button className="pill" aria-pressed={ortho} onClick={() => setOrtho(true)}>正交</button>
          <span style={{ width: 8 }} />
          <button className="pill" aria-pressed={wire} onClick={() => setWire(true)}>線框</button>
          <button className="pill" aria-pressed={!wire} onClick={() => setWire(false)}>材質</button>
        </div>
        {/* 深色時間軸 */}
        <div className={s.timeline}>
          <button aria-label={playing ? "暫停" : "播放轉台動畫"} onClick={() => setPlaying((p) => !p)} className={s.play}>{playing ? "❚❚" : "▶"}</button>
          <span>影格 {String(frame).padStart(3, "0")} / 120</span>
          <input
            type="range"
            min={0}
            max={119}
            value={frame}
            aria-label="影格"
            onChange={(e) => { setPlaying(false); setFrame(Number(e.target.value)); }}
            className={s.scrub}
            style={{ ["--p" as string]: `${(frame / 119) * 100}%` }}
          />
          <span style={{ opacity: 0.6 }}>{objects.length} 個物件</span>
        </div>
      </section>

      <MobileSheets left="場景大綱" right="屬性" />

      {/* 右：物件屬性 */}
      <aside aria-label="物件屬性" className="panel-right card">
        <h2 className="card-title" style={{ padding: "14px 16px 8px" }}>{tab === "scene" ? "場景" : selected ? selected.name : "未選取物件"}</h2>
        <div className="pill-row">
          <button className="pill" aria-pressed={tab === "object"} onClick={() => setTab("object")}>物件</button>
          <button className="pill" aria-pressed={tab === "scene"} onClick={() => setTab("scene")}>場景</button>
        </div>

        {tab === "scene" ? (
          <>
            <Toggle label="線框模式" checked={wire} onChange={setWire} accent="var(--teal)" />
            <Toggle label="正交攝影機" checked={ortho} onChange={setOrtho} accent="var(--teal)" />
            <Toggle label="轉台動畫" checked={playing} onChange={setPlaying} accent="var(--teal)" />
            <p className="panel-empty">場景使用暖色攝影棚光：一盞方向光加上環境光與地面接觸陰影。</p>
          </>
        ) : selected ? (
          <>
            {(["position", "rotation", "scale"] as const).map((key) => (
              <div key={key}>
                <div className="section-label" style={{ paddingTop: 4 }}>{{ position: "位置", rotation: "旋轉", scale: "縮放" }[key]}</div>
                <div className="grid3">
                  {["X", "Y", "Z"].map((ax, i) => (
                    <label key={ax} className="field" style={{ padding: "0 8px", gap: 6, height: 32 }}>
                      <span style={{ color: ["#E5484D", "#2EA44F", "#3D4BE0"][i] }}>{ax}</span>
                      <input type="number" step={key === "rotation" ? 5 : 0.1} value={selected[key][i]} onChange={(e) => setVec(key, i, Number(e.target.value))} />
                    </label>
                  ))}
                </div>
              </div>
            ))}
            <div className="divider" />
            <div className="section-label">材質</div>
            <div className={s.mats}>
              {(Object.keys(MATS) as MatPreset[]).map((k) => {
                const m = MATS[k];
                return (
                  <button key={k} aria-pressed={selected.mat === k} onClick={() => update(selected.id, { mat: k, metalness: m.metalness, roughness: m.roughness })}>
                    <span style={{ background: `radial-gradient(circle at 35% 30%, ${m.a}, ${m.b})` }} />
                    {m.label}
                  </button>
                );
              })}
            </div>
            <div className="swatches">
              {COLORS.map((c) => (
                <button key={c} className="swatch" style={{ width: 24, height: 24, background: c, border: c === "#F3EFE8" ? "1px solid var(--line)" : 0 }} aria-label={c} aria-pressed={selected.color === c} onClick={() => update(selected.id, { color: c })} />
              ))}
            </div>
            <Slider label="金屬度" value={selected.metalness} min={0} max={1} step={0.01} display={selected.metalness.toFixed(2)} onChange={(v) => update(selected.id, { metalness: v })} />
            <Slider label="粗糙度" value={selected.roughness} min={0} max={1} step={0.01} display={selected.roughness.toFixed(2)} onChange={(v) => update(selected.id, { roughness: v })} />
            <div className="divider" />
            <div className="section-label">光影</div>
            <Toggle label="投射陰影" checked={selected.castShadow} onChange={(v) => update(selected.id, { castShadow: v })} accent="var(--teal)" />
            <Toggle label="在算圖中顯示" checked={selected.visible} onChange={(v) => update(selected.id, { visible: v })} accent="var(--teal)" />
          </>
        ) : (
          <p className="panel-empty">在視窗或場景大綱中點一個物件來編輯。空白處點一下可取消選取。</p>
        )}

        <div style={{ flex: 1 }} />
        <div style={{ display: "flex", gap: 8, padding: "12px 16px 0" }}>
          <button className="btn" onClick={exportGLB}>匯出 .glb</button>
          <button className="btn btn-coral" style={{ flex: 1 }} onClick={() => {
            const c = document.querySelector<HTMLCanvasElement>(`.${s.viewport} canvas`);
            if (!c) return;
            const a = document.createElement("a");
            a.download = `${name}.png`;
            a.href = c.toDataURL("image/png");
            a.click();
          }}>算圖截圖</button>
        </div>
      </aside>
    </main>
  );
}
