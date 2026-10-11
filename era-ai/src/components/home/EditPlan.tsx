"use client";

import { useRef, useState } from "react";
import { SampleVideo } from "@/components/samples/SampleVideo";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { MODEL_NAME, outputCredits } from "@/lib/credits";
import { cn } from "@/lib/cn";

/** VIVI's decisions in the podcast sample, at the second each one lands on screen. */
const steps = [
  { at: 0.15, tag: "EP", name: "Episode badge", kind: "Pop-up" },
  { at: 0.5, tag: "LT", name: "Guest name tag", kind: "Lower third" },
  { at: 1.2, tag: "EM", name: "Reaction emoji, tracked to his face", kind: "Face-track" },
  { at: 2.55, tag: "ST", name: "$1M stat card counts up", kind: "Data" },
  { at: 3.3, tag: "AR", name: "Arrow draws to the speaker", kind: "Draw-on" },
  { at: 4.6, tag: "HT", name: "“HOT TAKE” slam and shake", kind: "Emphasis" },
  { at: 6.0, tag: "WV", name: "Live waveform to the full episode", kind: "Audio-reactive" },
  { at: 7.0, tag: "CT", name: "Swipe-up call to action", kind: "Call to action" },
] as const;

const CLIP_SECONDS = 9;
const timecode = (t: number) => `00:00:${String(Math.floor(t)).padStart(2, "0")}:${String(Math.round((t % 1) * 30)).padStart(2, "0")}`;

/**
 * Replaces the decorative hero timeline: a real sample plays while the list
 * lights up each decision VIVI made, with what that edit costs underneath.
 */
export function EditPlan() {
  const video = useRef<HTMLVideoElement>(null);
  const [time, setTime] = useState(0);
  const current = steps.reduce((n, s, i) => (time >= s.at ? i : n), -1);

  return (
    <section aria-labelledby="edit-plan-title" className="defer-render section-y border-t border-line">
      <div className="container-era">
        <SectionHeader
          id="edit-plan-title"
          eyebrow={`${MODEL_NAME} · AI Director`}
          title="Watch VIVI direct a real edit."
          lead="A real Era sample plays while each decision VIVI made lights up the moment it lands on screen, with the credit cost underneath."
        />
        <div className="frame mt-12 grid overflow-hidden bg-surface md:mt-16 md:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
          <SampleVideo ref={video} id="pod" label="Podcast clip edited by VIVI" onTimeUpdate={() => setTime(video.current?.currentTime ?? 0)} fill className="mx-auto w-full max-w-[20rem] md:max-w-none" />
          <div className="flex min-w-0 flex-col gap-5 p-5 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="t-h3">Podcast clip · {CLIP_SECONDS} s</h3>
              <span className="t-label inline-flex items-center gap-2 text-success">
                <span className="size-1.5 animate-[mo-blink_1.6s_steps(1)_infinite] rounded-full bg-success" aria-hidden />
                Live edit plan
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
              <div className="h-full rounded-full bg-accent transition-[width] duration-200 ease-linear" style={{ width: `${Math.min(100, (time / CLIP_SECONDS) * 100)}%` }} />
            </div>
            <ol className="grid gap-1.5" aria-label="Edit decisions">
              {steps.map((s, i) => {
                const state = i < current ? "done" : i === current ? "now" : "next";
                return (
                  <li
                    key={s.tag}
                    aria-current={state === "now" ? "step" : undefined}
                    className={cn(
                      "grid grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition-colors duration-300 sm:grid-cols-[6.5rem_auto_minmax(0,1fr)_auto]",
                      state === "now" ? "border-accent bg-accent/10 text-ink" : "border-transparent",
                      state === "done" ? "text-ink-2" : state === "next" ? "text-muted" : "",
                    )}
                  >
                    <span className="hidden font-mono text-xs tabular-nums sm:block">{timecode(s.at)}</span>
                    <span className={cn("flex size-6 items-center justify-center rounded-md font-mono text-[10px] font-semibold", state === "now" ? "bg-accent text-on-accent" : state === "done" ? "bg-ink text-bg" : "bg-line text-ink-2")}>{s.tag}</span>
                    <span className="min-w-0">{s.name}</span>
                    <span className="t-label hidden text-[10px] sm:block">{s.kind}</span>
                  </li>
                );
              })}
            </ol>
            <dl className="mt-auto grid grid-cols-1 gap-2 sm:grid-cols-3">
              {[
                ["Mode", "AI Director"],
                ["This clip", `${outputCredits("director", CLIP_SECONDS)} credits`],
                ["Same edit, 60 s", `${outputCredits("director", 60)} credits`],
              ].map(([k, v]) => (
                <div key={k} className="frame bg-bg px-4 py-3">
                  <dt className="t-label text-muted">{k}</dt>
                  <dd className="mt-1.5 font-display text-xl font-semibold tracking-[-0.02em] tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
