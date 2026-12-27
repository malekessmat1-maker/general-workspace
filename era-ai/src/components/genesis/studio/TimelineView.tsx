"use client";

import { clock, type Timeline } from "./engine";

const NAME: Record<string, string> = {
  cut: "Shots", camera: "Camera", captions: "Captions", title: "Title", visuals: "Graphics", music: "Music", effects: "Sounds", voice: "Voice",
};
const TONE: Record<string, string> = {
  cut: "var(--track-footage)", camera: "var(--track-footage)", captions: "var(--track-caption)", title: "var(--track-caption)", visuals: "var(--track-motion)",
  music: "var(--accent)", effects: "var(--accent)", voice: "var(--accent)",
};

/** Everything in the edit over time. Pressing a block plays from there. */
export function TimelineView({ timeline, now, onSeek }: { timeline: Timeline; now: number; onSeek: (s: number) => void }) {
  const at = (s: number) => `${(100 * Math.min(s, timeline.seconds)) / timeline.seconds}%`;
  return (
    <div className="overflow-x-auto rounded-[var(--radius-lg)] bg-stage p-4 text-stage-ink" data-testid="timeline">
      <div className="relative min-w-[40rem]">
        <div className="relative ms-20 h-5 font-mono text-[0.625rem] text-stage-muted" aria-hidden>
          {Array.from({ length: Math.floor(timeline.seconds / 5) + 1 }, (_, k) => k * 5).map((s) => <span key={s} className="absolute" style={{ insetInlineStart: at(s) }}>{clock(s)}</span>)}
        </div>
        {timeline.layers.map((l) => (
          <div key={l.id} className="flex items-center">
            <span className="w-20 shrink-0 text-xs text-stage-muted">{NAME[l.id] ?? l.label}</span>
            <div className="relative my-0.5 h-7 flex-1 rounded-sm bg-stage-raised">
              {l.items.map((b, k) => (
                <button
                  key={k} type="button" onClick={() => onSeek(b.start)} title={`${b.label} (${clock(b.start)})`} aria-label={`${NAME[l.id] ?? l.label}: ${b.label}, at ${clock(b.start)}`}
                  className="absolute inset-y-0.5 overflow-hidden rounded-[3px] px-1.5 text-start text-[0.625rem] leading-6 whitespace-nowrap text-white hover:brightness-125"
                  style={{ insetInlineStart: at(b.start), width: `max(3px, calc(${at(b.end - b.start)} - 1px))`, background: `color-mix(in oklab, ${TONE[l.id] ?? "var(--accent)"} 70%, black)` }}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>
        ))}
        <div aria-hidden className="pointer-events-none absolute inset-y-0 end-0 start-20">
          <div className="absolute inset-y-0 w-px bg-signal" style={{ insetInlineStart: at(now) }} />
        </div>
      </div>
    </div>
  );
}
