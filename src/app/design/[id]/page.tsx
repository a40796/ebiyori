import type { Metadata } from "next";
import { Suspense } from "react";
import EditorRoute from "./EditorRoute";

export const metadata: Metadata = { title: "UI 設計 · 繪圖App" };

export default function Page({ params }: PageProps<"/design/[id]">) {
  return (
    <Suspense>
      <EditorRoute params={params} />
    </Suspense>
  );
}
