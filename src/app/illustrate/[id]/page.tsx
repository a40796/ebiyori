import type { Metadata } from "next";
import { Suspense } from "react";
import EditorRoute from "./EditorRoute";

export const metadata: Metadata = { title: "插畫 · 繪圖App" };

export default function Page({ params }: PageProps<"/illustrate/[id]">) {
  return (
    <Suspense>
      <EditorRoute params={params} />
    </Suspense>
  );
}
