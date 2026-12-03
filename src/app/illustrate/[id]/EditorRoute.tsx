"use client";

import { DocLoader } from "@/components/DocLoader";
import IllustrationEditor, { type IllustrationData } from "../IllustrationEditor";

export default function EditorRoute({ params }: { params: Promise<{ id: string }> }) {
  return <DocLoader<IllustrationData> params={params} kind="illustrate" delay={0} render={(p) => <IllustrationEditor key={p.doc.id} {...p} />} />;
}
