"use client";

import { DocLoader } from "@/components/DocLoader";
import DesignEditor, { type DesignData } from "../DesignEditor";

export default function EditorRoute({ params }: { params: Promise<{ id: string }> }) {
  return <DocLoader<DesignData> params={params} kind="design" render={(p) => <DesignEditor key={p.doc.id} {...p} />} />;
}
