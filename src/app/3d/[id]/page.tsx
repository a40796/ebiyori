import type { Metadata } from "next";
import { Suspense } from "react";
import EditorRoute from "./EditorRoute";

export const metadata: Metadata = { title: "3D · 繪圖App" };

export default function Page({ params }: PageProps<"/3d/[id]">) {
  return (
    <Suspense>
      <EditorRoute params={params} />
    </Suspense>
  );
}
