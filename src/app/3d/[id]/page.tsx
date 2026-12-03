import type { Metadata } from "next";
import { Suspense } from "react";
import EditorRoute from "./EditorRoute";

export const metadata: Metadata = { title: "3D · 絵日和" };

export default function Page({ params }: PageProps<"/3d/[id]">) {
  return (
    <Suspense>
      <EditorRoute params={params} />
    </Suspense>
  );
}
