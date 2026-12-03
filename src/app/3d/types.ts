export type Prim = "box" | "sphere" | "cylinder" | "plane" | "torus";
export type Vec3 = [number, number, number];
export type MatPreset = "plastic" | "metal" | "glass" | "cloth";

export type Obj = {
  id: string;
  name: string;
  type: Prim;
  position: Vec3;
  rotation: Vec3; // 角度（度）
  scale: Vec3;
  color: string;
  mat: MatPreset;
  metalness: number;
  roughness: number;
  castShadow: boolean;
  visible: boolean;
};

export const MATS: Record<MatPreset, { label: string; a: string; b: string; metalness: number; roughness: number; transmission?: number }> = {
  plastic: { label: "亮面塑膠", a: "#B9C0FF", b: "#3D4BE0", metalness: 0.1, roughness: 0.3 },
  metal: { label: "金屬", a: "#FFFFFF", b: "#7A7570", metalness: 0.95, roughness: 0.25 },
  glass: { label: "玻璃", a: "#E8FBFF", b: "#9CCFDA", metalness: 0, roughness: 0.05, transmission: 0.9 },
  cloth: { label: "布料", a: "#F6D9C9", b: "#B5765A", metalness: 0, roughness: 0.95 },
};

export type TMode = "select" | "translate" | "rotate" | "scale";
