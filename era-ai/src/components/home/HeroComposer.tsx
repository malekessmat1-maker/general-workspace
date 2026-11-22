"use client";

import dynamic from "next/dynamic";

/**
 * The homepage prompt box, loaded after the first screen: its code (uploads, the style picker, the assistant) is the
 * heaviest part of the homepage and isn't needed to read the opener. The placeholder keeps the same height, so nothing
 * shifts when it arrives.
 */
const Composer = dynamic(() => import("@/components/create/Composer").then((m) => m.Composer), {
  ssr: false,
  loading: () => (
    <div aria-hidden className="h-[132px] rounded-[24px] border border-white/10 bg-white/[0.03]" />
  ),
});

export function HeroComposer({ studio }: { studio: boolean }) {
  return <Composer variant="hero" studio={studio} />;
}
