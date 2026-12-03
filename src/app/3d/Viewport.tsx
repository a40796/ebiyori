"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Edges, Grid, OrbitControls, TransformControls, GizmoHelper, GizmoViewport } from "@react-three/drei";
import { useRef, useState } from "react";
import * as THREE from "three";
import { MATS, type Obj, type TMode, type Vec3 } from "./types";

const D2R = Math.PI / 180;

function Geometry({ type }: { type: Obj["type"] }) {
  switch (type) {
    case "sphere": return <sphereGeometry args={[0.5, 48, 32]} />;
    case "cylinder": return <cylinderGeometry args={[0.5, 0.5, 1, 48]} />;
    case "plane": return <boxGeometry args={[1.4, 0.04, 1.4]} />;
    case "torus": return <torusGeometry args={[0.4, 0.16, 24, 64]} />;
    default: return <boxGeometry args={[1, 1, 1]} />;
  }
}

function Mesh({
  o,
  selected,
  wire,
  onSelect,
}: {
  o: Obj;
  selected: boolean;
  wire: boolean;
  onSelect: (id: string) => void;
}) {
  const m = MATS[o.mat];
  return (
    <mesh
      name={o.id}
      visible={o.visible}
      position={o.position}
      rotation={o.rotation.map((r) => r * D2R) as Vec3}
      scale={o.scale}
      castShadow={o.castShadow}
      receiveShadow
      onClick={(e) => { e.stopPropagation(); onSelect(o.id); }}
    >
      <Geometry type={o.type} />
      <meshPhysicalMaterial
        color={o.color}
        metalness={o.metalness}
        roughness={o.roughness}
        transmission={m.transmission ?? 0}
        thickness={0.5}
        wireframe={wire}
        clearcoat={o.mat === "plastic" ? 0.6 : 0}
      />
      {selected && <Edges color="#FF5B2E" lineWidth={2} threshold={20} />}
    </mesh>
  );
}

function Turntable({ playing, frame, setFrame, children }: { playing: boolean; frame: number; setFrame: (f: number) => void; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  const acc = useRef(frame);
  useFrame((_, dt) => {
    if (playing) {
      acc.current = (acc.current + dt * 24) % 120;
      setFrame(Math.floor(acc.current));
    } else acc.current = frame;
    if (g.current) g.current.rotation.y = (acc.current / 120) * Math.PI * 2;
  });
  return <group ref={g}>{children}</group>;
}

const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

/** 以名稱在場景中找到選取的網格，掛上移動／旋轉／縮放控制軸 */
function SelectedGizmo({
  sel,
  mode,
  onTransform,
}: {
  sel: string;
  mode: Exclude<TMode, "select">;
  onTransform: (id: string, p: Pick<Obj, "position" | "rotation" | "scale">) => void;
}) {
  const scene = useThree((st) => st.scene);
  const [, setTick] = useState(0);
  const target = scene.getObjectByName(sel);
  // 新增的物件要等下一個影格才掛進場景
  useFrame(() => {
    if (!target && scene.getObjectByName(sel)) setTick((n) => n + 1);
  });
  if (!target) return null;
  return (
    <TransformControls
      object={target}
      mode={mode}
      size={0.8}
      onObjectChange={() => {
        onTransform(sel, {
          position: target.position.toArray().map((n) => round(n)) as Vec3,
          rotation: [target.rotation.x, target.rotation.y, target.rotation.z].map((r) => round(r / D2R, 1)) as Vec3,
          scale: target.scale.toArray().map((n) => round(n)) as Vec3,
        });
      }}
    />
  );
}

export default function Viewport({
  objects,
  sel,
  mode,
  wire,
  ortho,
  playing,
  frame,
  setFrame,
  onSelect,
  onTransform,
}: {
  objects: Obj[];
  sel: string | null;
  mode: TMode;
  wire: boolean;
  ortho: boolean;
  playing: boolean;
  frame: number;
  setFrame: (f: number) => void;
  onSelect: (id: string | null) => void;
  onTransform: (id: string, p: Pick<Obj, "position" | "rotation" | "scale">) => void;
}) {

  return (
    <Canvas
      key={ortho ? "o" : "p"}
      shadows
      orthographic={ortho}
      camera={ortho ? { position: [6, 5, 6], zoom: 110 } : { position: [4.2, 3.2, 5.2], fov: 38 }}
      onPointerMissed={() => onSelect(null)}
      gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}
      style={{ background: "transparent" }}
    >
      <ambientLight intensity={0.55} color="#FFF3E6" />
      <hemisphereLight args={["#FFF6EA", "#C9B9A2", 0.5]} />
      <directionalLight
        position={[-4, 7, 4]}
        intensity={1.6}
        color="#FFE9CF"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
      />
      <Turntable playing={playing} frame={frame} setFrame={setFrame}>
        {objects.map((o) => (
          <Mesh key={o.id} o={o} selected={o.id === sel} wire={wire} onSelect={onSelect} />
        ))}
      </Turntable>
      <ContactShadows position={[0, 0.001, 0]} opacity={0.35} scale={14} blur={2.4} far={4} color="#5A4A35" />
      <Grid
        position={[0, 0, 0]}
        args={[30, 30]}
        cellSize={0.5}
        cellThickness={0.6}
        cellColor="#B9AE9C"
        sectionSize={2}
        sectionThickness={1}
        sectionColor="#A2967F"
        fadeDistance={22}
        fadeStrength={1.5}
        infiniteGrid
      />
      {sel && mode !== "select" && !playing && <SelectedGizmo sel={sel} mode={mode} onTransform={onTransform} />}
      <OrbitControls makeDefault enableDamping target={[0, 0.5, 0]} maxPolarAngle={Math.PI / 2.05} />
      <GizmoHelper alignment="top-right" margin={[64, 64]}>
        <GizmoViewport axisColors={["#E5484D", "#2EA44F", "#3D4BE0"]} labelColor="#fff" />
      </GizmoHelper>
    </Canvas>
  );
}
