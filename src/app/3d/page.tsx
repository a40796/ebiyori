import type { Metadata } from "next";
import { OpenLatest } from "@/components/DocLoader";

export const metadata: Metadata = { title: "3D · 絵日和" };

export default function Page() {
  return <OpenLatest kind="3d" />;
}
