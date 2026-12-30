"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { Minus, Play, Plus, X } from "lucide-react";
import { loadFilmstrip, thumbAt, type Thumb } from "@/components/editor/filmstrip";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { clock, type Timeline } from "./engine";
import { about, moment, type Part, respell, trim, wishes } from "./parts";

const NAME: Record<string, string> = {
  cut: "Shots", camera: "Camera", captions: "Captions", title: "Title", visuals: "Graphics", music: "Music", effects: "Sounds", voice: "Voice",
};
const TONE: Record<string, string> = {
  cut: "var(--track-footage)", camera: "var(--track-footage)", captions: "var(--track-caption)", title: "var(--track-caption)", visuals: "var(--track-motion)",
  music: "var(--accent)", effects: "var(--accent)", voice: "var(--accent)",
};
const ZOOMS = [1, 2, 4];

type Props = {
  timeline: Timeline; now: number; /** Shows that moment. */ onSeek: (s: number) => void; /** Plays from there. */ onPlay: (s: number) => void;
  /** The film on the screen, for the pictures on the shots. */ film?: string | null;
  /** Sends a wish or a question about a block; true when it was taken. */ onAsk: (request: string) => Promise<boolean>;
  /** Nothing can be changed now. */ disabled: boolean;
  /** Something is just being sent: only then can no question be asked either. */ busy?: boolean;
};

/** Everything in the edit over time. A block can be picked, asked about and changed; the change is an ordinary request in the conversation. */
export function TimelineView({ timeline, now, onSeek, onPlay, film, onAsk, disabled, busy = disabled }: Props) {
  const [zoom, setZoom] = useState(1);
  const [picked, setPicked] = useState<Part | null>(null);
  const [strip, setStrip] = useState<{ of: string; thumbs: Thumb[] } | null>(null);
  const total = timeline.seconds;
  const at = (s: number) => `${(100 * Math.min(s, total)) / total}%`;

  useEffect(() => {
    if (!film) return;
    let here = true;
    void loadFilmstrip(film, total, (t) => here && setStrip({ of: film, thumbs: t })).then((t) => here && t.length && setStrip({ of: film, thumbs: t }));
    return () => { here = false; };
  }, [film, total]);
  const thumbs = strip && strip.of === film ? strip.thumbs : [];

  const step = zoom >= 4 ? 1 : zoom >= 2 ? 2 : 5;
  const isPicked = (layer: string, b: { start: number; end: number }) => picked?.layer === layer && picked.start === b.start && picked.end === b.end;

  return (
    <section aria-label="Timeline" className="rounded-[var(--radius-lg)] bg-stage text-stage-ink" data-testid="timeline">
      <div className="flex items-center justify-between gap-3 px-4 pt-3">
        <p className="text-xs text-stage-muted">{picked ? "" : "Pick a part to ask about it or change it."}</p>
        <div className="flex items-center gap-1" role="group" aria-label="Timeline size">
          <button type="button" aria-label="Show more of the film" disabled={zoom === ZOOMS[0]} onClick={() => setZoom(ZOOMS[ZOOMS.indexOf(zoom) - 1])} className="flex size-9 items-center justify-center rounded-md hover:bg-stage-raised disabled:opacity-40"><Minus aria-hidden className="size-4" /></button>
          <button type="button" aria-label="Look closer" disabled={zoom === ZOOMS.at(-1)} onClick={() => setZoom(ZOOMS[ZOOMS.indexOf(zoom) + 1])} className="flex size-9 items-center justify-center rounded-md hover:bg-stage-raised disabled:opacity-40"><Plus aria-hidden className="size-4" /></button>
        </div>
      </div>
      <div className="overflow-x-auto px-4 pb-4">
        <div className="relative" style={{ minWidth: `${40 * zoom}rem` }}>
          <div className="relative ms-20 h-7">
            <div aria-hidden className="pointer-events-none absolute inset-0 font-mono text-[0.625rem] text-stage-muted">
              {Array.from({ length: Math.floor(total / step) + 1 }, (_, k) => k * step).map((s) => <span key={s} className="absolute" style={{ insetInlineStart: at(s) }}>{clock(s)}</span>)}
            </div>
            <input
              type="range" min={0} max={total} step={0.1} value={Math.min(now, total)} onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="Position in the film" aria-valuetext={clock(now)} className="absolute inset-0 size-full cursor-ew-resize opacity-0 focus-visible:opacity-60"
            />
          </div>
          {timeline.layers.map((l) => (
            <div key={l.id} className="flex items-center">
              <span className="w-20 shrink-0 text-xs text-stage-muted">{NAME[l.id] ?? l.label}</span>
              <div className={cn("relative my-0.5 flex-1 rounded-sm bg-stage-raised", l.id === "cut" ? "h-12" : "h-9")}>
                {l.items.map((b, k) => {
                  const on = isPicked(l.id, b);
                  const pictures = l.id === "cut" && thumbs.length ? Math.max(1, Math.round(((b.end - b.start) / total) * 14 * zoom)) : 0;
                  return (
                    <button
                      key={k} type="button" aria-pressed={on} title={`${b.label} (${clock(b.start)})`} aria-label={`${NAME[l.id] ?? l.label}: ${b.label}, at ${clock(b.start)}`}
                      onClick={() => {
                        setPicked(on ? null : { layer: l.id, ...b });
                        if (!on) onSeek(b.start);
                      }}
                      className={cn("absolute inset-y-0.5 overflow-hidden rounded-[3px] text-start text-[0.6875rem] whitespace-nowrap text-white hover:brightness-125", on ? "z-10 outline-2 outline-offset-1 outline-white" : "")}
                      style={{ insetInlineStart: at(b.start), width: `max(4px, calc(${at(b.end - b.start)} - 1px))`, background: `color-mix(in oklab, ${TONE[l.id] ?? "var(--accent)"} 70%, black)` }}
                    >
                      {pictures ? (
                        <span aria-hidden className="absolute inset-0 flex opacity-80">
                          {Array.from({ length: pictures }, (_, i) => thumbAt(thumbs, b.start + ((i + 0.5) / pictures) * (b.end - b.start))).map((t, i) => (
                            // eslint-disable-next-line @next/next/no-img-element -- a picture drawn in this page from the film itself
                            t ? <img key={i} src={t.url} alt="" className="h-full min-w-0 flex-1 object-cover" /> : null
                          ))}
                        </span>
                      ) : null}
                      <span dir="auto" className={cn("relative block truncate px-1.5", l.id === "cut" ? "leading-[2.75rem] [text-shadow:0_1px_3px_#000]" : "leading-8")}>{b.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <div aria-hidden className="pointer-events-none absolute inset-y-0 end-0 start-20">
            <div className="absolute inset-y-0 w-0.5 bg-signal" style={{ insetInlineStart: at(now) }} />
          </div>
        </div>
      </div>
      {picked ? (
        <PartPanel
          key={`${picked.layer}${picked.start}`} part={picked} disabled={disabled} busy={busy} onClose={() => setPicked(null)} onSeek={onSeek} onPlay={onPlay}
          onAsk={async (request, asks) => {
            const taken = await onAsk(request);
            if (taken && !asks) setPicked(null); // the film changes: its blocks are others
            return taken;
          }}
        />
      ) : null}
    </section>
  );
}

type PanelProps = { part: Part; disabled: boolean; busy: boolean; onClose: () => void; onSeek: (s: number) => void; onPlay: (s: number) => void; onAsk: (request: string, asks?: boolean) => Promise<boolean> };

function PartPanel({ part, disabled, busy, onClose, onSeek, onPlay, onAsk }: PanelProps) {
  const [text, setText] = useState("");
  const [from, setFrom] = useState(part.start);
  const [to, setTo] = useState(part.end);
  const [wrong, setWrong] = useState("");
  const [right, setRight] = useState("");
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    void top.current?.scrollIntoView({ block: "nearest" }); // a promise in the newest browsers: never an effect's answer
  }, []);

  const shorter = trim(part, from, to);
  const words = part.layer === "captions" ? [...new Set(part.label.split(/\s+/).map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")).filter(Boolean))] : [];
  const field = "h-11 min-w-0 rounded-[var(--radius-md)] border border-white/20 bg-stage px-3 text-sm text-stage-ink placeholder:text-stage-muted disabled:opacity-60";

  async function send(e: FormEvent) {
    e.preventDefault();
    if (text.trim() && (await onAsk(about(part, text), true))) setText("");
  }

  return (
    <div ref={top} className="border-t border-white/10 p-4" data-testid="part">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-sm">
          <span className="font-medium">{NAME[part.layer] ?? "Part"}</span> <span className="font-mono text-xs text-stage-muted">{moment(part.start)} to {moment(part.end)}</span>
          <span dir="auto" className="mt-0.5 block truncate text-stage-muted">{part.label}</span>
        </p>
        <button type="button" aria-label="Close" onClick={onClose} className="-me-2 -mt-2 flex size-11 shrink-0 items-center justify-center rounded-md hover:bg-stage-raised"><X aria-hidden className="size-4" /></button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Chip onClick={() => onPlay(part.start)}><Play aria-hidden className="size-3.5" /> Play from here</Chip>
        {wishes(part).map((w) => <Chip key={w.id} disabled={w.asks ? busy : disabled} onClick={() => void onAsk(w.request, w.asks)}>{w.label}</Chip>)}
      </div>

      {part.layer === "cut" && part.end - part.start >= 1.2 ? (
        <fieldset className="mt-4" disabled={disabled}>
          <legend className="text-xs text-stage-muted">Trim. Cuts land between words, never inside one.</legend>
          <div className="mt-2 grid gap-x-6 gap-y-2 sm:grid-cols-2">
            <label className="flex items-center gap-3 text-sm"><span className="w-10">Start</span>
              <input type="range" className="h-9 flex-1" min={part.start} max={part.end} step={0.1} value={from} onChange={(e) => { const v = Math.min(Number(e.target.value), to - 0.5); setFrom(v); onSeek(v); }} aria-valuetext={moment(from)} />
              <span className="w-12 font-mono text-xs">{moment(from)}</span></label>
            <label className="flex items-center gap-3 text-sm"><span className="w-10">End</span>
              <input type="range" className="h-9 flex-1" min={part.start} max={part.end} step={0.1} value={to} onChange={(e) => { const v = Math.max(Number(e.target.value), from + 0.5); setTo(v); onSeek(v); }} aria-valuetext={moment(to)} />
              <span className="w-12 font-mono text-xs">{moment(to)}</span></label>
          </div>
          {shorter ? <Chip className="mt-2" onClick={() => void onAsk(shorter)}>Trim to {(to - from).toFixed(1)} s</Chip> : null}
        </fieldset>
      ) : null}

      {words.length ? (
        <form
          className="mt-4 flex flex-wrap items-center gap-2"
          onSubmit={(e) => { e.preventDefault(); if (wrong && right.trim()) void onAsk(respell(wrong, right)); }}
        >
          <label className="sr-only" htmlFor="wrong">Word to correct</label>
          <select id="wrong" value={wrong} disabled={disabled} onChange={(e) => { setWrong(e.target.value); setRight(e.target.value); }} className={field}>
            <option value="">Correct a word</option>
            {words.map((w) => <option key={w}>{w}</option>)}
          </select>
          {wrong ? (
            <>
              <label className="sr-only" htmlFor="right">Written like this</label>
              <input id="right" dir="auto" value={right} disabled={disabled} onChange={(e) => setRight(e.target.value)} className={cn(field, "flex-1")} />
              <Chip type="submit" disabled={disabled || !right.trim() || right.trim() === wrong}>Correct it</Chip>
            </>
          ) : null}
        </form>
      ) : null}

      <form onSubmit={send} className="mt-4 flex gap-2">
        <label className="sr-only" htmlFor="about">Ask or say what to change here</label>
        <input id="about" dir="auto" maxLength={500} value={text} disabled={busy} onChange={(e) => setText(e.target.value)} placeholder={disabled ? "Ask about this part" : "Ask, or say what to change here"} className={cn(field, "flex-1")} />
        <Button type="submit" disabled={busy || !text.trim()}>Send</Button>
      </form>
    </div>
  );
}

function Chip({ className, type = "button", ...rest }: React.ComponentProps<"button">) {
  return <button type={type} className={cn("inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/20 px-3.5 text-sm hover:bg-stage-raised disabled:opacity-50", className)} {...rest} />;
}
