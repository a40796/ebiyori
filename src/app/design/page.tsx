import type { Metadata } from "next";
import { OpenLatest } from "@/components/DocLoader";

export const metadata: Metadata = { title: "UI 設計 · 繪圖App" };

export default function Page() {
  return <OpenLatest kind="design" />;
}
