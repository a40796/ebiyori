import type { Metadata } from "next";
import { OpenLatest } from "@/components/DocLoader";

export const metadata: Metadata = { title: "插畫 · 繪圖App" };

export default function Page() {
  return <OpenLatest kind="illustrate" />;
}
