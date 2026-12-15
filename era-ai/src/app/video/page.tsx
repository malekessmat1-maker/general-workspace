import type { Metadata } from "next";
import { AiVideoTool } from "@/components/tools/AiVideoTool";
import { AnimatedScenePanel } from "@/components/tools/AnimatedScenePanel";
import { animEnginesOn } from "@/lib/engines/client-flags";
import { ToolHeader, ToolNote } from "@/components/tools/ToolHeader";
import { getAccount } from "@/lib/account";

export const metadata: Metadata = {
  title: "AI Video — generate video clips",
  description: "Describe a shot and Era generates an AI video clip you can download or use in your edit.",
  alternates: { canonical: "/video" },
};

/** AI Video on its own: generate clips from a description. */
export default async function VideoPage() {
  const account = await getAccount();
  return (
    <ToolHeader label="AI Video" title="Generate AI video clips" lead="Describe a shot — the subject, the place, the light, the camera — and Era makes a short video clip. Download it, or use it in an edit.">
      {account ? (
        <div className="space-y-8">
          <AiVideoTool />
          {animEnginesOn() && <AnimatedScenePanel />}
        </div>
      ) : (
        <ToolNote href="/login?next=/video" cta="Log in or sign up">Log in to make AI video clips.</ToolNote>
      )}
    </ToolHeader>
  );
}
