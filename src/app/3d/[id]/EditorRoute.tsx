"use client";

import { DocLoader } from "@/components/DocLoader";
import ThreeEditor, { type SceneData } from "../ThreeEditor";

export default function EditorRoute({ params }: { params: Promise<{ id: string }> }) {
  return <DocLoader<SceneData> params={params} kind="3d" render={(p) => <ThreeEditor key={p.doc.id} {...p} />} />;
}
