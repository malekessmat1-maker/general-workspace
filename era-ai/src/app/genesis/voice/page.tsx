import type { Metadata } from "next";
import { BackLink } from "@/components/genesis/studio/BackLink";
import { VoiceRoom } from "@/components/genesis/studio/VoiceRoom";
import { editorAccount } from "@/lib/genesis/pages";

export const metadata: Metadata = { title: "Voices and permissions", robots: { index: false } };

export default async function VoicePage() {
  await editorAccount("/genesis/voice");
  return (
    <div className="container-era pb-24 pt-10 md:pt-14">
      <BackLink />
      <VoiceRoom />
    </div>
  );
}
