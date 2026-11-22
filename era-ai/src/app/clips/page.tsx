import type { Metadata } from "next";
import { ClipsStudio } from "@/components/clips/ClipsStudio";
import { ToolHeader, ToolNote } from "@/components/tools/ToolHeader";
import { getAccount } from "@/lib/account";
import { clipsService } from "@/lib/clips/server";
import { epochFeaturesFor } from "@/lib/epoch/server";

export const metadata: Metadata = {
  title: "Clips — turn a long video into short clips",
  description: "Upload a podcast, stream or long video. Era finds the moments people react to, cuts each into a short with captions and motion, and lays it out for vertical.",
  alternates: { canonical: "/clips" },
};

const LEAD = "Upload a podcast, stream, interview or talk — up to 8 hours. Era finds the moments people react to, cuts each one into a finished short with captions and motion, and lays it out for vertical: the speaker, a split screen, or your facecam over the gameplay.";

/** Long video → short clips. */
export default async function ClipsPage() {
  const account = await getAccount();
  if (!account) {
    return (
      <ToolHeader label="Clips" title="One long video, many short clips" lead={LEAD}>
        <ToolNote href="/login?next=/clips" cta="Log in or sign up">Log in to make clips.</ToolNote>
      </ToolHeader>
    );
  }
  const features = await epochFeaturesFor(account);
  const available = features.includes("export") && clipsService() !== null;
  return (
    <>
      <ToolHeader label="Clips" title="One long video, many short clips" lead={LEAD} />
      <div className="container-era max-w-5xl py-12">
        {available ? (
          <ClipsStudio />
        ) : (
          <ToolNote href="/chat" cta="Open Studio">Clips isn&apos;t switched on for your account yet. You can still cut clips in the Studio chat.</ToolNote>
        )}
      </div>
    </>
  );
}
