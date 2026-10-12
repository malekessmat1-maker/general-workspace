"use client";

import { useMemo, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import type { CaptionLook } from "@/components/previews/CaptionPreview";
import { type CaptionAnimationId, type CaptionStyleId, captionAnimations, captionStyles } from "@/content/captions";
import { type MotionTypeId, motionTypes } from "@/content/motion";
import { podcastCuts, podcastEvents, timecode } from "@/content/podcastDemo";
import { cn } from "@/lib/cn";
import { PodcastComposition, type PodcastHandle } from "./PodcastComposition";

const demoStyles: CaptionStyleId[] = ["clean", "highlight", "punch", "editorial", "boxed", "glass"];

type Row = { at: number; label: string; kind: string; type: MotionTypeId | "base" | "cut" };

/**
 * Homepage demo: the same podcast clip with switchable caption style,
 * animation and motion types. The edit plan beside it is generated from the
 * timeline that draws the overlays, so its timestamps are exactly what plays.
 */
export function CaptionMotionDemo() {
  const player = useRef<PodcastHandle>(null);
  const [style, setStyle] = useState<CaptionStyleId>("highlight");
  const [animation, setAnimation] = useState<CaptionAnimationId>("pop");
  const [types, setTypes] = useState<MotionTypeId[]>(["type1", "type2", "type3"]);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);

  const look: CaptionLook = { style, animation, textColor: "#FFFFFF", highlightColor: "#DAC898", size: "m", position: "bottom", wordsPerLine: "few" };

  const rows: Row[] = useMemo(
    () =>
      [
        ...podcastCuts.slice(1).map((c) => ({ at: c.at, label: c.label, kind: "Cut", type: "cut" as const })),
        ...podcastEvents.filter((e) => e.type === "base" || types.includes(e.type)).map((e) => ({ at: e.at, label: e.label, kind: e.kind, type: e.type })),
      ].sort((a, b) => a.at - b.at),
    [types],
  );
  const current = rows.reduce((idx, r, i) => (r.at <= time ? i : idx), -1);

  const toggleType = (id: MotionTypeId) => setTypes((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));

  return (
    <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:gap-16">
      <div className="mx-auto w-full max-w-[380px]">
        <div className="rounded-[28px] bg-charcoal p-2.5 shadow-[0_40px_80px_-40px_rgba(23,27,24,0.6)]">
          <PodcastComposition ref={player} captions={look} types={types} onTime={setTime} onPlayingChange={setPlaying} className="rounded-[20px]" />
        </div>
        <div className="mt-4 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => player.current?.toggle()}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-line-strong px-4 text-sm font-medium hover:border-ink"
            aria-label={playing ? "Pause the demo" : "Play the demo"}
          >
            {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
            {playing ? "Pause" : "Play"}
          </button>
          <p className="font-mono text-xs text-muted" aria-hidden>
            {timecode(time)} / 00:12.0
          </p>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted">
          Demonstration edit. Footage: licensed stock (Mixkit), muted. Captions and graphics are drawn live by this page; the script is illustrative.
        </p>
      </div>

      <div className="min-w-0">
        <fieldset>
          <legend className="t-label text-muted">Motion types — combine any</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {motionTypes.map((t) => {
              const checked = types.includes(t.id);
              return (
                <label key={t.id} className={cn("inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)]", checked ? "border-accent bg-accent text-on-accent" : "border-line-strong hover:border-ink")}>
                  <input type="checkbox" className="sr-only" checked={checked} onChange={() => toggleType(t.id)} />
                  <span className="font-mono text-[11px] opacity-70">{t.code}</span> {t.name}
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="mt-7 grid gap-7 sm:grid-cols-2">
          <fieldset>
            <legend className="t-label text-muted">Caption style</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {demoStyles.map((id) => (
                <Chip key={id} name="demo-style" checked={style === id} onChange={() => setStyle(id)}>
                  {captionStyles.find((s) => s.id === id)!.name}
                </Chip>
              ))}
            </div>
          </fieldset>
          <label className="block">
            <span className="t-label text-muted">Caption animation</span>
            <select value={animation} onChange={(e) => setAnimation(e.target.value as CaptionAnimationId)} className="mt-3 h-11 w-full rounded-full border border-line-strong bg-raised px-4 text-sm">
              {captionAnimations.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} — {a.description}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-9">
          <div className="flex items-baseline justify-between gap-4 border-b border-line-strong pb-3">
            <h3 className="t-label text-ink">Edit plan</h3>
            <p className="text-xs text-muted">Select a row to jump there</p>
          </div>
          <ol className="divide-y divide-line">
            {rows.map((r, i) => (
              <li key={`${r.kind}-${r.at}-${r.label}`}>
                <button
                  type="button"
                  onClick={() => player.current?.seek(r.at + 0.05)}
                  aria-current={i === current ? "step" : undefined}
                  className={cn("grid w-full grid-cols-[4.5rem_1fr_auto] items-center gap-3 py-2.5 text-left text-sm transition-colors", i === current ? "text-ink" : i < current ? "text-ink-2" : "text-muted hover:text-ink")}
                >
                  <span className="font-mono text-xs tabular-nums">{timecode(r.at)}</span>
                  <span className="flex min-w-0 items-center gap-2">
                    <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full transition-colors", i === current ? "bg-highlight-ink" : i < current ? "bg-ink/40" : "bg-line-strong")} />
                    <span className="truncate">{r.label}</span>
                  </span>
                  <span className="hidden font-mono text-[11px] uppercase tracking-[0.06em] text-muted sm:block">{r.type === "cut" ? "Edit" : r.type === "base" ? "Captions" : motionTypes.find((t) => t.id === r.type)!.name}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

function Chip({ name, checked, onChange, children }: { name: string; checked: boolean; onChange: () => void; children: React.ReactNode }) {
  return (
    <label className={cn("inline-flex min-h-10 cursor-pointer items-center rounded-full border px-3.5 text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)]", checked ? "border-ink bg-ink text-bg" : "border-line-strong hover:border-ink")}>
      <input type="radio" name={name} className="sr-only" checked={checked} onChange={onChange} />
      {children}
    </label>
  );
}
