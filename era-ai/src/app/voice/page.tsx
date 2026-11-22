import type { Metadata } from "next";
import Link from "next/link";
import { VoiceStudio } from "@/components/account/VoiceStudio";
import { ToolHeader, ToolNote } from "@/components/tools/ToolHeader";
import { VoiceTool } from "@/components/tools/VoiceTool";
import { getAccount } from "@/lib/account";
import { epochFeaturesFor } from "@/lib/epoch/server";
import { planFeatureAllowed } from "@/lib/plan-access";
import { includedWith } from "@/lib/plan-features";

export const metadata: Metadata = {
  title: "Voice — voiceovers, voice cloning and dubbing",
  description: "Make a voiceover from text, clone your own voice, or dub a video into another language.",
  alternates: { canonical: "/voice" },
};

/** Voice on its own: a voiceover from text, your own cloned voice, and dubbing. */
export default async function VoicePage() {
  const account = await getAccount();
  if (!account) {
    return (
      <ToolHeader label="Voice" title="Voiceovers, your voice, dubbing" lead="Turn text into a voiceover, clone your own voice, or dub a video into another language.">
        <ToolNote href="/login?next=/voice" cta="Log in or sign up">Log in to use Voice.</ToolNote>
      </ToolHeader>
    );
  }
  const [voiceAllowed, dubAllowed, features] = await Promise.all([
    planFeatureAllowed(account, "voice"),
    planFeatureAllowed(account, "dub"),
    epochFeaturesFor(account),
  ]);
  const canClone = voiceAllowed && features.includes("voice");
  const canDub = dubAllowed && features.includes("dub");
  return (
    <>
      <ToolHeader label="Voice" title="Voiceovers, your voice, dubbing" lead="Turn text into a voiceover, clone your own voice, or dub a video into another language." />
      <div className="container-era grid max-w-3xl gap-12 py-12">
        <section aria-labelledby="vo">
          <h2 id="vo" className="t-h3">Make a voiceover</h2>
          <p className="mt-1.5 text-sm text-muted">Type the words and pick a voice. Listen, then download it.</p>
          <div className="mt-4">{voiceAllowed ? <VoiceTool /> : <ToolNote>{includedWith("voice")}</ToolNote>}</div>
        </section>

        {/* A feature the plan includes but that isn't switched on yet stays hidden; it appears once the switch is on. */}
        {(canClone || !voiceAllowed) && (
        <section aria-labelledby="clone">
          <h2 id="clone" className="t-h3">Clone your voice</h2>
          <p className="mt-1.5 text-sm text-muted">Record a short script once, then make speech in your own voice.</p>
          <div className="mt-4">
            {canClone ? (
              <VoiceStudio languagesAvailable={features.includes("languages")} />
            ) : (
              <ToolNote>{includedWith("voice")}</ToolNote>
            )}
          </div>
        </section>
        )}

        {(canDub || !dubAllowed) && (
        <section aria-labelledby="dub">
          <h2 id="dub" className="t-h3">Dub a video</h2>
          <p className="mt-1.5 text-sm text-muted">Translate a finished edit into another language, in your own voice.</p>
          <div className="mt-4 rounded-[18px] border border-line bg-raised p-5 text-sm text-ink-2">
            {canDub ? (
              <p>
                Open a finished video in <Link href="/chat" className="font-medium text-ink underline underline-offset-4">Studio</Link> and press <strong>Dub in my voice</strong> under it.
              </p>
            ) : (
              <p>{includedWith("dub")} <Link href="/pricing" className="font-medium text-ink underline underline-offset-4">See plans</Link></p>
            )}
          </div>
        </section>
        )}
      </div>
    </>
  );
}
