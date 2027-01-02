"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Clapperboard, Loader2, Play, Square } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { clock, engine, fileUrl, type Angle, type Angles } from "./engine";
import { useSay } from "./Room";

const OPENING = 8; // seconds: what the engine draws of a film before anyone chooses it
const STILL = 1.2; // where it stands before it plays: the first words are on the picture by then

/** An upright film is shown small beside or above its words; a wide one takes the width there is. */
const frame = (aspect: string) => {
  const [w, h] = aspect.split(":").map(Number);
  return { style: { aspectRatio: `${w} / ${h}` }, className: cn("w-full rounded-[var(--radius-md)]", w < h ? "sm:h-80 sm:w-auto sm:self-start" : "") };
};

/** Plays the first seconds of one film, with its sound. Only one plays at a time. */
function Opening({ film, src, aspect, playing, onPlay, onEnd }: { film: Angle; src: string; aspect: string; playing: boolean; onPlay: () => void; onEnd: () => void }) {
  const L = useSay();
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (playing) {
      v.currentTime = 0;
      void v.play().catch(onEnd);
    } else if (!v.paused || v.ended) {
      v.pause();
      v.currentTime = STILL;
    }
  }, [playing, onEnd]);
  const { style, className } = frame(aspect);
  return (
    <div className={cn("relative overflow-hidden bg-[var(--screen)]", className)} style={style}>
      <video
        ref={video} src={`${src}#t=${STILL}`} playsInline preload="metadata" className="size-full object-contain" onEnded={onEnd}
        onTimeUpdate={(e) => film.current && e.currentTarget.currentTime >= OPENING && onEnd()}
      />
      <button
        type="button" onClick={playing ? onEnd : onPlay} aria-label={L(playing ? "Stop the opening of “{0}”" : "Play the opening of “{0}”", film.title)}
        className="group absolute inset-0 flex items-end p-2 focus-visible:outline-offset-[-4px]"
      >
        <span className={cn("flex size-11 items-center justify-center rounded-full bg-black/60 text-white transition-opacity", playing ? "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" : "")}>
          {playing ? <Square aria-hidden className="size-4 fill-current" /> : <Play aria-hidden className="size-5 translate-x-px fill-current" />}
        </span>
      </button>
    </div>
  );
}

/**
 * The other films of a recording, underneath the edit it recommends: what each one is, how it opens, and taking it. The
 * openings appear when they are really drawn. Hidden where the engine does not offer it.
 */
export function AnglesPanel({ id, version, aspect, idle, open, onOpen, onTake, onMix, onPlay }: {
  id: string; version: number; aspect: string; idle: boolean; open: boolean; onOpen: (open: boolean) => void;
  onTake: (film: Angle) => void; onMix: (opening: number, rest: number) => void; onPlay: () => void;
}) {
  const L = useSay();
  const [list, setList] = useState<Angles | "off" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState<number | null>(null);
  const [pair, setPair] = useState<[number, number]>([2, 1]);
  const box = useRef<HTMLElement>(null);

  const load = useCallback(async (show: boolean) => {
    const r = await engine<Angles>(`projects/${id}/angles`, show ? "POST" : "GET", show ? {} : undefined);
    if (r.ok) setList(r.data);
    else if (r.status === 404) setList("off");
    else if (show) setError(r.error);
    return r.ok;
  }, [id]);

  // what there is for this version; opening the panel also starts drawing the openings that are missing
  useEffect(() => {
    if (!idle) return;
    const t = setTimeout(() => {
      setError(null);
      void load(open);
    }, 0);
    return () => clearTimeout(t);
  }, [idle, open, version, load]);

  const drawing = open && list !== "off" && list?.status === "drawing";
  useEffect(() => {
    if (!drawing) return;
    const t = setInterval(() => void load(false), 1500);
    return () => clearInterval(t);
  }, [drawing, load]);

  const stop = useCallback(() => setPlaying(null), []);
  useEffect(() => {
    if (open) box.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [open]);

  if (list === "off") return null;
  if (!open) {
    return (
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button variant="outline" disabled={!idle || list === null} onClick={() => onOpen(true)} data-testid="another-angle"><Clapperboard aria-hidden className="size-4" /> {L("Try another angle")}</Button>
        <p className="text-sm text-muted">{L("See what else this recording could be, before anything is made.")}</p>
      </div>
    );
  }
  const films = list?.films ?? [];
  const choose = films.length > 1;
  const left = list?.left_seconds;
  return (
    <section ref={box} aria-labelledby="angles-title" className="mt-6 rounded-[var(--radius-lg)] border border-line p-5" data-testid="angles" data-status={list?.status ?? "loading"} data-by={list?.by ?? ""}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="angles-title" className="font-display text-lg font-semibold tracking-tight">{L("Another angle")}</h2>
          <p className="mt-1 text-sm text-muted">{L("Different films from the same recording. Watch how each one opens, then take one. What you have now is one undo away.")}</p>
        </div>
        <Button variant="ghost" className="-me-2 -mt-2 text-muted" onClick={() => {
          stop();
          onOpen(false);
        }}>{L("Close")}</Button>
      </div>

      {error ? <p role="alert" className="field-error mt-3">{L(error)}</p> : null}
      {list?.why ? <p className="mt-4 text-sm" data-testid="angles-why">{list.why}</p> : null}
      {drawing ? (
        <p role="status" className="mt-4 flex items-center gap-2 text-sm text-muted">
          <Loader2 aria-hidden className="size-4 animate-spin text-accent-ink motion-reduce:animate-none" />
          {!left ? L("Drawing how they open.") : left < 60 ? L("Drawing how they open. About {0} seconds left.", Math.max(5, Math.ceil(left / 5) * 5)) : L("Drawing how they open. About {0} minutes left.", Math.ceil(left / 60))}
        </p>
      ) : list?.status === "failed" ? (
        <p role="alert" className="mt-4 flex flex-wrap items-center gap-3 text-sm">{L("The openings could not be drawn.")} <Button variant="outline" disabled={!idle} onClick={() => void load(true)}>{L("Try again")}</Button></p>
      ) : null}

      {!list && !error ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-3" role="status" aria-label={L("Looking for other films in your recording")}>
          {[1, 2, 3].map((k) => <div key={k} className="skeleton h-48 rounded-[var(--radius-md)]" />)}
        </div>
      ) : choose ? (
        <ol className="mt-4 grid gap-5 sm:grid-cols-3 sm:gap-4">
          {films.map((f) => (
            <li key={`${f.n}${f.title}`} data-testid="angle" data-n={f.n} data-ready={f.ready} data-current={f.current} className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-4 sm:flex sm:flex-col sm:gap-3">
              {f.ready ? (
                <Opening
                  film={f} src={fileUrl(`projects/${id}/angles/${f.n}/opening?v=${version}-${f.n}`)} aspect={aspect} playing={playing === f.n} onEnd={stop}
                  onPlay={() => {
                    onPlay();
                    setPlaying(f.n);
                  }}
                />
              ) : (
                <div className={cn("flex items-end p-3 text-xs text-muted", f.problem ? "bg-surface" : "skeleton", frame(aspect).className)} style={frame(aspect).style}>{f.problem ?? (list?.status === "drawing" ? L("Its opening is being drawn") : "")}</div>
              )}
              <div className="flex min-w-0 flex-1 flex-col">
                <h3 className="font-medium" dir="auto">{f.title}</h3>
                <p className="mt-1 text-sm text-ink-2" dir="auto">{f.sentence}</p>
                <p className="mt-2 text-xs text-muted"><span className="font-mono">{clock(f.seconds)}</span>{f.mood ? <> · <span dir="auto">{f.mood}</span></> : null}{f.recommended && !f.current ? L(" · the editor's first choice") : ""}</p>
                <div className="mt-3 sm:mt-auto sm:pt-3">
                  {f.current ? <p className="flex min-h-11 items-center text-sm text-muted">{L("The edit you have")}</p> : (
                    <Button variant="outline" disabled={!idle || Boolean(f.problem)} onClick={() => {
                      stop();
                      onTake(f);
                    }}>{L("Use this one")}</Button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>
      ) : null}

      {choose ? (
        <details className="mt-5 border-t border-line pt-4 text-sm" data-testid="mix">
          <summary className="cursor-pointer text-muted">{L("Put two of them together")}</summary>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            {(["Open like", "Go on like"] as const).map((label, k) => (
              <label key={label} className="flex min-w-0 flex-col gap-1.5">
                <span className="font-medium">{L(label)}</span>
                <select
                  value={pair[k]} disabled={!idle} onChange={(e) => setPair((was) => (k ? [was[0], Number(e.target.value)] : [Number(e.target.value), was[1]]))}
                  className="h-11 max-w-60 rounded-[var(--radius-md)] border border-line-strong bg-raised px-3 text-base sm:text-sm"
                >
                  {films.map((f) => <option key={f.n} value={f.n}>{f.n}. {f.title}</option>)}
                </select>
              </label>
            ))}
            <Button variant="outline" disabled={!idle || pair[0] === pair[1]} onClick={() => {
              stop();
              onMix(pair[0], pair[1]);
            }}>{L("Make it")}</Button>
          </div>
        </details>
      ) : null}
    </section>
  );
}
