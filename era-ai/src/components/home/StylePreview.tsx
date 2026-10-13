"use client";

import Link from "next/link";
import { useState } from "react";
import { CaptionPlayer } from "@/components/previews/CaptionPlayer";
import { ChoiceGroup } from "@/components/ui/Choice";
import { SpeedLine } from "@/components/ui/SpeedLine";
import { type CaptionStyleId, captionSpeed, captionStyles } from "@/content/captions";

/** A compact, curated caption preview. The full set lives on /captions and in the Style Test. */
const curated: { id: CaptionStyleId; highlight: string }[] = [
  { id: "punch", highlight: "#FF5A1F" },
  { id: "highlight", highlight: "#7C3AED" },
  { id: "editorial", highlight: "#FF5A1F" },
  { id: "glow", highlight: "#00E5FF" },
];

export function StylePreview() {
  const [style, setStyle] = useState<CaptionStyleId>("punch");
  const [speed, setSpeed] = useState<number>(captionSpeed.default);
  const current = captionStyles.find((s) => s.id === style)!;
  const highlight = curated.find((c) => c.id === style)!.highlight;
  return (
    <section aria-labelledby="style-title" className="section-y border-t border-line">
      <div className="container-era grid items-center gap-10 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <h2 id="style-title" className="t-h2">Pick a style in seconds.</h2>
          <p className="mt-4 text-lg text-ink-2">Captions are part of every edit. Try four of the {captionStyles.length} looks here and set how fast the words appear.</p>
          <ChoiceGroup
            className="mt-8"
            legend="Caption look"
            options={curated.map((c) => ({ id: c.id, label: captionStyles.find((s) => s.id === c.id)!.name }))}
            value={style}
            onChange={setStyle}
          />
          <p className="mt-4 text-ink-2">{current.description}</p>
          <SpeedLine className="mt-6 max-w-md" value={speed} onChange={setSpeed} />
          <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-[0.9375rem] font-medium">
            <Link href="/style-lab" className="inline-flex min-h-11 items-center underline decoration-line-strong underline-offset-4 hover:decoration-accent">Take the full Style Test</Link>
            <Link href="/captions" className="inline-flex min-h-11 items-center underline decoration-line-strong underline-offset-4 hover:decoration-accent">See all caption styles</Link>
          </div>
        </div>
        <div className="mx-auto w-full max-w-[300px] lg:col-span-5 lg:col-start-8">
          <CaptionPlayer
            key={style}
            look={{ style, animation: "pop", textColor: "#FFFFFF", highlightColor: highlight, size: "m", position: "bottom", wordsPerLine: "few", speed }}
            label={`${current.name} preview`}
          />
        </div>
      </div>
    </section>
  );
}
