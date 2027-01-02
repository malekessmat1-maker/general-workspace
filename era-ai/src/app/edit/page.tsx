import type { Metadata } from "next";
import { Composer } from "@/components/create/Composer";
import { ToolHeader } from "@/components/tools/ToolHeader";
import { claudeHealth } from "@/lib/claude/server";
import { toNewEditor } from "@/lib/genesis/pages";

export const metadata: Metadata = {
  title: "Edit — edit your footage",
  description: "Upload your video and say how to edit it: cuts, captions, pace and length. Era does the edit.",
  alternates: { canonical: "/edit" },
};

/** Edit on its own: upload footage, describe the edit. */
export default async function EditPage() {
  await toNewEditor();
  return (
    <ToolHeader label="Edit" title="Edit your footage" lead="Upload a video and say how you want it cut — captions, pace, length, the shape for TikTok or YouTube. Era does the edit.">
      <Composer focus="edit" initialOutput="director" studio={claudeHealth().mode !== "off"} />
    </ToolHeader>
  );
}
