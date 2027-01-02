"use client";

import { type FormEvent, type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { Minus, Play, Plus, X } from "lucide-react";
import { loadFilmstrip, loadWaveform, thumbAt, type Thumb } from "@/components/editor/filmstrip";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { clock, type Timeline } from "./engine";
import { about, moment, type Part, pulled, respell, saidIn, shown, strokes, trim, wishes } from "./parts";
import { useSay } from "./Room";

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
  /** What is done here is asked for in Arabic. */ arabic?: boolean;
  /** Nothing can be changed now. */ disabled: boolean;
  /** Something is just being sent: only then can no question be asked either. */ busy?: boolean;
};

/** Everything in the edit over time. A block can be picked, asked about and changed; the change is an ordinary request in the conversation. */
export function TimelineView({ timeline, now, onSeek, onPlay, film, onAsk, disabled, busy = disabled, arabic = false }: Props) {
  const L = useSay();
  const [zoom, setZoom] = useState(1);
  const [picked, setPicked] = useState<Part | null>(null);
  const [ends, setEnds] = useState({ from: 0, to: 0 }); // where the picked shot would begin and end
  const [wave, setWave] = useState<{ of: string; levels: Float32Array } | null>(null);
  const [strip, setStrip] = useState<{ of: string; thumbs: Thumb[] } | null>(null);
  const total = timeline.seconds;
  const name = (layer: string, label: string) => L(NAME[layer] ?? label);
  /** The engine's own names of blocks, in the language of the page; what is said or written in the film stays as it is. */
  const called = (label: string) => (/^Shot \d+$/.test(label) ? L("Shot {0}", label.slice(5)) : ["Zoom", "Music", "Sound", "Your voice", "Voice-over"].includes(label) ? L(label) : label);
  const at = (s: number) => `${(100 * Math.min(s, total)) / total}%`;

  useEffect(() => {
    if (!film) return;
    let here = true;
    void loadFilmstrip(film, total, (t) => here && setStrip({ of: film, thumbs: t })).then((t) => here && t.length && setStrip({ of: film, thumbs: t }))
      .then(() => loadWaveform(film)).then((levels) => here && levels && setWave({ of: film, levels }));
    return () => { here = false; };
  }, [film, total]);
  const thumbs = strip && strip.of === film ? strip.thumbs : [];

  const bars = 160 * zoom;
  const sound = useMemo(() => (wave && wave.of === film ? strokes(wave.levels, bars) : null), [wave, film, bars]);
  const captions = timeline.layers.find((l) => l.id === "captions")?.items ?? [];
  const spoken = (s: { start: number; end: number }) => saidIn(s, captions).map((c) => c.label).join(" ");
  function pick(part: Part | null) {
    setPicked(part);
    if (!part) return;
    setEnds({ from: part.start, to: part.end });
    onSeek(part.start);
  }
  /** An edge of the picked shot, pulled along the row. */
  function pull(e: PointerEvent<HTMLElement>, edge: "start" | "end") {
    const row = e.currentTarget.closest("[data-row]")?.getBoundingClientRect();
    if (!row || !picked || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const next = pulled(picked, edge, ((e.clientX - row.left) / row.width) * total, ends);
    setEnds(next);
    onSeek(edge === "start" ? next.from : next.to);
  }

  const step = zoom >= 4 ? 1 : zoom >= 2 ? 2 : 5;
  const isPicked = (layer: string, b: { start: number; end: number }) => picked?.layer === layer && picked.start === b.start && picked.end === b.end;

  return (
    <section aria-label={L("Timeline")} className="rounded-[var(--radius-lg)] bg-stage text-stage-ink" data-testid="timeline">
      <div className="flex items-center justify-between gap-3 px-4 pt-3">
        <p className="text-xs text-stage-muted">{picked ? "" : L("Pick a part to ask about it or change it. Pull the edges of a picked shot to make it shorter.")}</p>
        <div className="flex items-center gap-1" role="group" aria-label={L("Timeline size")}>
          <button type="button" aria-label={L("Show more of the film")} disabled={zoom === ZOOMS[0]} onClick={() => setZoom(ZOOMS[ZOOMS.indexOf(zoom) - 1])} className="flex size-9 items-center justify-center rounded-md hover:bg-stage-raised disabled:opacity-40"><Minus aria-hidden className="size-4" /></button>
          <button type="button" aria-label={L("Look closer")} disabled={zoom === ZOOMS.at(-1)} onClick={() => setZoom(ZOOMS[ZOOMS.indexOf(zoom) + 1])} className="flex size-9 items-center justify-center rounded-md hover:bg-stage-raised disabled:opacity-40"><Plus aria-hidden className="size-4" /></button>
        </div>
      </div>
      <div className="overflow-x-auto px-4 pb-4">
        <div className="relative" style={{ minWidth: `${40 * zoom}rem` }}>
          <div className="relative ms-20 h-7">
            <div aria-hidden dir="ltr" className="pointer-events-none absolute inset-0 font-mono text-[0.625rem] text-stage-muted">
              {Array.from({ length: Math.floor(total / step) + 1 }, (_, k) => k * step).map((s) => <span key={s} className="absolute" style={{ insetInlineStart: at(s) }}>{clock(s)}</span>)}
            </div>
            <input
              dir="ltr" type="range" min={0} max={total} step={0.1} value={Math.min(now, total)} onChange={(e) => onSeek(Number(e.target.value))}
              aria-label={L("Position in the film")} aria-valuetext={clock(now)} className="absolute inset-0 size-full cursor-ew-resize opacity-0 focus-visible:opacity-60"
            />
          </div>
          {timeline.layers.map((l) => (
            <div key={l.id} className="flex items-center">
              <span className="w-20 shrink-0 text-xs text-stage-muted">{name(l.id, l.label)}</span>
              <div data-row dir="ltr" className={cn("relative my-0.5 flex-1 rounded-sm bg-stage-raised", l.id === "cut" ? "h-12" : "h-9")}>
                {shown(l.items, total).map((b, k) => {
                  const on = isPicked(l.id, b);
                  const pictures = l.id === "cut" && thumbs.length ? Math.max(1, Math.round(((b.end - b.start) / total) * 14 * zoom)) : 0;
                  return (
                    <button
                      key={k} type="button" aria-pressed={on} title={`${called(b.label)} (${clock(b.start)})${l.id === "cut" ? ` ${spoken(b)}` : ""}`} aria-label={L("{0}: {1}, at {2}", name(l.id, l.label), called(b.label), clock(b.start))}
                      onClick={() => pick(on ? null : { layer: l.id, ...b })}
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
                      <span dir="auto" className={cn("relative block truncate px-1.5", l.id === "cut" ? "leading-[2.75rem] [text-shadow:0_1px_3px_#000]" : "leading-8")}>{l.id === "cut" ? spoken(b) || called(b.label) : called(b.label)}</span>
                    </button>
                  );
                })}
                {l.id === "cut" && picked?.layer === "cut" && picked.end - picked.start >= 1.2 && !disabled ? (
                  <>
                    <span aria-hidden className="pointer-events-none absolute inset-y-0.5 z-20 bg-black/70" style={{ insetInlineStart: at(picked.start), width: at(ends.from - picked.start) }} />
                    <span aria-hidden className="pointer-events-none absolute inset-y-0.5 z-20 bg-black/70" style={{ insetInlineStart: at(ends.to), width: at(picked.end - ends.to) }} />
                    {(["start", "end"] as const).map((edge) => (
                      // the sliders below do the same for a keyboard
                      <span
                        key={edge} aria-hidden data-testid={`edge-${edge}`} className="absolute inset-y-0 z-20 w-4 -translate-x-1/2 cursor-ew-resize touch-none after:absolute after:inset-y-0 after:left-1/2 after:w-1 after:-translate-x-1/2 after:rounded-full after:bg-white"
                        style={{ insetInlineStart: at(edge === "start" ? ends.from : ends.to) }}
                        onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); }}
                        onPointerMove={(e) => pull(e, edge)}
                      />
                    ))}
                  </>
                ) : null}
              </div>
            </div>
          ))}
          {sound ? (
            <div className="flex items-center" data-testid="waveform">
              <span className="w-20 shrink-0 text-xs text-stage-muted">{L("Sound")}</span>
              <svg aria-hidden viewBox={`0 0 ${bars} 100`} preserveAspectRatio="none" className="my-0.5 h-9 flex-1 rounded-sm bg-stage-raised">
                <path d={sound.map((h, k) => `M${k + 0.5} ${50 - 46 * h}V${50 + 46 * h + 1}`).join("")} stroke="var(--accent)" strokeWidth="0.6" />
              </svg>
            </div>
          ) : null}
          <div aria-hidden className="pointer-events-none absolute inset-y-0 end-0 start-20">
            <div dir="ltr" className="absolute inset-y-0 w-0.5 bg-signal" style={{ insetInlineStart: at(now) }} />
          </div>
        </div>
      </div>
      {picked ? (
        <PartPanel
          key={`${picked.layer}${picked.start}`} part={picked} said={picked.layer === "cut" ? saidIn(picked, captions) : []} onPick={pick} ends={ends} onEnds={setEnds} arabic={arabic} disabled={disabled} busy={busy} onClose={() => setPicked(null)} onSeek={onSeek} onPlay={onPlay}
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

type PanelProps = {
  part: Part; /** The lines that are said in it. */ said: Part[]; onPick: (p: Part) => void;
  /** Where the shot would begin and end. */ ends: { from: number; to: number }; onEnds: (e: { from: number; to: number }) => void;
  disabled: boolean; busy: boolean; /** They write Arabic. */ arabic: boolean; onClose: () => void; onSeek: (s: number) => void; onPlay: (s: number) => void; onAsk: (request: string, asks?: boolean) => Promise<boolean> };

function PartPanel({ part, said, onPick, ends: { from, to }, onEnds, disabled, busy, arabic, onClose, onSeek, onPlay, onAsk }: PanelProps) {
  const L = useSay();
  const [text, setText] = useState("");
  const [wrong, setWrong] = useState("");
  const [right, setRight] = useState("");
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    void top.current?.scrollIntoView({ block: "nearest" }); // a promise in the newest browsers: never an effect's answer
  }, []);

  const shorter = trim(part, from, to, arabic);
  const words = part.layer === "captions" ? [...new Set(part.label.split(/\s+/).map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")).filter(Boolean))] : [];
  const field = "h-11 min-w-0 rounded-[var(--radius-md)] border border-white/20 bg-stage px-3 text-sm text-stage-ink placeholder:text-stage-muted disabled:opacity-60";

  async function send(e: FormEvent) {
    e.preventDefault();
    if (text.trim() && (await onAsk(about(part, text, arabic), true))) setText("");
  }

  return (
    <div ref={top} className="border-t border-white/10 p-4" data-testid="part">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-sm">
          <span className="font-medium">{L(NAME[part.layer] ?? "Part")}</span> <span className="font-mono text-xs text-stage-muted">{L("{0} to {1}", moment(part.start), moment(part.end))}</span>
          <span dir="auto" className="mt-0.5 block truncate text-stage-muted">{/^Shot \d+$/.test(part.label) ? L("Shot {0}", part.label.slice(5)) : L(part.label)}</span>
        </p>
        <button type="button" aria-label={L("Close")} onClick={onClose} className="-me-2 -mt-2 flex size-11 shrink-0 items-center justify-center rounded-md hover:bg-stage-raised"><X aria-hidden className="size-4" /></button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Chip onClick={() => onPlay(part.start)}><Play aria-hidden className="size-3.5" /> {L("Play from here")}</Chip>
        {wishes(part, arabic).map((w) => <Chip key={w.id} disabled={w.asks ? busy : disabled} onClick={() => void onAsk(w.request, w.asks)}>{L(w.label)}</Chip>)}
      </div>

      {said.length ? (
        <div className="mt-4" data-testid="said-in-shot">
          <p className="text-xs text-stage-muted">{L("Said in this shot. Pick a line to hear it or cut it out.")}</p>
          <p dir="auto" className="mt-1.5 flex flex-wrap gap-1.5">
            {said.map((c) => <button key={c.start} type="button" onClick={() => onPick(c)} className="min-h-9 rounded-md bg-stage-raised px-2.5 text-sm hover:brightness-125">{c.label}</button>)}
          </p>
        </div>
      ) : null}

      {part.layer === "cut" && part.end - part.start >= 1.2 ? (
        <fieldset className="mt-4" disabled={disabled}>
          <legend className="text-xs text-stage-muted">{L("Trim. Cuts land between words, never inside one.")}</legend>
          <div className="mt-2 grid gap-x-6 gap-y-2 sm:grid-cols-2">
            <label className="flex items-center gap-3 text-sm"><span className="w-10">{L("Start")}</span>
              <input dir="ltr" type="range" className="h-9 flex-1" min={part.start} max={part.end} step={0.1} value={from} onChange={(e) => { const n = pulled(part, "start", Number(e.target.value), { from, to }); onEnds(n); onSeek(n.from); }} aria-valuetext={moment(from)} />
              <span className="w-12 font-mono text-xs">{moment(from)}</span></label>
            <label className="flex items-center gap-3 text-sm"><span className="w-10">{L("End")}</span>
              <input dir="ltr" type="range" className="h-9 flex-1" min={part.start} max={part.end} step={0.1} value={to} onChange={(e) => { const n = pulled(part, "end", Number(e.target.value), { from, to }); onEnds(n); onSeek(n.to); }} aria-valuetext={moment(to)} />
              <span className="w-12 font-mono text-xs">{moment(to)}</span></label>
          </div>
          {shorter ? <Chip className="mt-2" onClick={() => void onAsk(shorter)}>{L("Trim to {0} s", (to - from).toFixed(1))}</Chip> : null}
        </fieldset>
      ) : null}

      {words.length ? (
        <form
          className="mt-4 flex flex-wrap items-center gap-2"
          onSubmit={(e) => { e.preventDefault(); if (wrong && right.trim()) void onAsk(respell(wrong, right, arabic)); }}
        >
          <label className="sr-only" htmlFor="wrong">{L("Word to correct")}</label>
          <select id="wrong" value={wrong} disabled={disabled} onChange={(e) => { setWrong(e.target.value); setRight(e.target.value); }} className={field}>
            <option value="">{L("Correct a word")}</option>
            {words.map((w) => <option key={w}>{w}</option>)}
          </select>
          {wrong ? (
            <>
              <label className="sr-only" htmlFor="right">{L("Written like this")}</label>
              <input id="right" dir="auto" value={right} disabled={disabled} onChange={(e) => setRight(e.target.value)} className={cn(field, "flex-1")} />
              <Chip type="submit" disabled={disabled || !right.trim() || right.trim() === wrong}>{L("Correct it")}</Chip>
            </>
          ) : null}
        </form>
      ) : null}

      <form onSubmit={send} className="mt-4 flex gap-2">
        <label className="sr-only" htmlFor="about">{L("Ask or say what to change here")}</label>
        <input id="about" dir={text ? "auto" : undefined} maxLength={500} value={text} disabled={busy} onChange={(e) => setText(e.target.value)} placeholder={disabled ? L("Ask about this part") : L("Ask, or say what to change here")} className={cn(field, "flex-1")} />
        <Button type="submit" disabled={busy || !text.trim()}>{L("Send")}</Button>
      </form>
    </div>
  );
}

function Chip({ className, type = "button", ...rest }: React.ComponentProps<"button">) {
  return <button type={type} className={cn("inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/20 px-3.5 text-sm hover:bg-stage-raised disabled:opacity-50", className)} {...rest} />;
}
