"use client";

import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import {
  type CaptionAnimationId,
  type CaptionPositionId,
  type CaptionSizeId,
  type CaptionStyleId,
  type WordsPerLineId,
  captionSampleLine,
  captionSizes,
} from "@/content/captions";
import { useInViewport, usePrefersReducedMotion } from "@/hooks/useMedia";
import { cn } from "@/lib/cn";

export type CaptionLook = {
  style: CaptionStyleId;
  animation: CaptionAnimationId;
  textColor: string;
  highlightColor: string;
  size: CaptionSizeId;
  position: CaptionPositionId;
  wordsPerLine: WordsPerLineId;
};

/** One spoken word every TICK_MS; each chunk holds for HOLD_TICKS after its last word. */
const TICK_MS = 420;
const HOLD_TICKS = 3;
const chunkSizes: Record<WordsPerLineId, number> = { one: 1, few: 3, sentence: 7 };

/** Base font size per style, in container-query width units (at Medium). */
const baseSize: Record<CaptionStyleId, number> = {
  punch: 12.5, clean: 8.6, boxed: 8.2, outline: 12.5, editorial: 10.5, mono: 7.4,
  highlight: 9.4, marker: 8.6, gradient: 10, glow: 8.4, stacked: 9.6, sticker: 8.4, glass: 7.4, cinema: 7.8, duo: 10,
};

/** Approximate advance width per character, per face, so the longest word always fits the frame. */
const charWidth: Partial<Record<CaptionStyleId, number>> = { punch: 0.5, outline: 0.5, stacked: 0.5, mono: 0.62, highlight: 0.72, glow: 0.74, duo: 0.66 };
const fitCap = (style: CaptionStyleId, words: string[]) => 82 / (Math.max(...words.map((w) => w.length)) * (charWidth[style] ?? 0.6));

type Entry = { name: string; ms: number; ease: string; unit: "word" | "letter" | "line"; highlight: boolean; letterStagger?: number };

const entry: Record<CaptionAnimationId, Entry> = {
  pop: { name: "cap-pop", ms: 380, ease: "var(--ease-snap)", unit: "word", highlight: true },
  rise: { name: "cap-rise", ms: 460, ease: "var(--ease-out-expo)", unit: "word", highlight: true },
  karaoke: { name: "cap-fade", ms: 180, ease: "ease-out", unit: "line", highlight: true },
  typewriter: { name: "cap-type", ms: 1, ease: "step-end", unit: "letter", highlight: true },
  bounce: { name: "cap-bounce", ms: 520, ease: "ease-out", unit: "word", highlight: true },
  slam: { name: "cap-slam", ms: 260, ease: "var(--ease-out-expo)", unit: "word", highlight: true },
  fade: { name: "cap-fade", ms: 520, ease: "ease-out", unit: "line", highlight: false },
  slide: { name: "cap-slide", ms: 420, ease: "var(--ease-out-expo)", unit: "word", highlight: true },
  wipe: { name: "cap-wipe", ms: 340, ease: "var(--ease-in-out)", unit: "word", highlight: true },
  flip: { name: "cap-flip", ms: 480, ease: "var(--ease-out-expo)", unit: "word", highlight: true },
  focus: { name: "cap-focus", ms: 700, ease: "var(--ease-out-expo)", unit: "line", highlight: false },
  scramble: { name: "cap-fade", ms: 1, ease: "linear", unit: "letter", highlight: true },
  cascade: { name: "cap-cascade", ms: 360, ease: "var(--ease-out-expo)", unit: "letter", highlight: true, letterStagger: 28 },
  glitch: { name: "cap-glitch", ms: 240, ease: "steps(3, end)", unit: "word", highlight: true },
  push: { name: "cap-push", ms: 0, ease: "linear", unit: "line", highlight: false },
};

function chunk(words: string[], size: number): string[][] {
  const out: string[][] = [];
  for (let i = 0; i < words.length; i += size) out.push(words.slice(i, i + size));
  return out;
}

/** Picks charcoal or white text for a solid background colour. */
export function readableOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.32 ? "#171B18" : "#ffffff";
}

const softShadow = "0 0.04em 0.18em rgba(0,0,0,0.55), 0 0.02em 0.04em rgba(0,0,0,0.5)";

function wordStyle(look: CaptionLook, active: boolean, index: number): CSSProperties {
  const { style, textColor, highlightColor } = look;
  const color = active ? highlightColor : textColor;
  switch (style) {
    case "clean":
      return { color, textShadow: softShadow };
    case "punch":
      return { color, WebkitTextStroke: "0.07em #0b0d0b", paintOrder: "stroke fill", textShadow: "0 0.06em 0 rgba(0,0,0,0.65)" };
    case "highlight":
      return {
        color: active ? readableOn(highlightColor) : textColor,
        background: active ? highlightColor : "transparent",
        padding: "0.02em 0.18em",
        borderRadius: "0.16em",
        textShadow: active ? "none" : softShadow,
      };
    case "boxed":
      return { color: active ? highlightColor : textColor, background: "rgba(16,19,17,0.88)", padding: "0.1em 0.3em", boxDecorationBreak: "clone" };
    case "glass":
      return { color: active ? highlightColor : textColor };
    case "editorial":
      return { color, fontStyle: active ? "italic" : "normal", textShadow: softShadow };
    case "cinema":
      return { color: "#F7DD72", textShadow: "0 0.05em 0.1em rgba(0,0,0,0.9), 0 0 0.35em rgba(0,0,0,0.5)" };
    case "marker":
      return {
        color: textColor,
        backgroundImage: `linear-gradient(transparent 56%, ${active ? highlightColor : "transparent"} 56%, ${active ? highlightColor : "transparent"} 90%, transparent 90%)`,
        textShadow: softShadow,
      };
    case "outline":
      return { color: active ? highlightColor : "transparent", WebkitTextStroke: `0.04em ${active ? highlightColor : textColor}` };
    case "stacked":
      return {
        display: "block",
        color: active ? highlightColor : textColor,
        fontSize: active ? "1.5em" : "0.82em",
        lineHeight: 0.95,
        textShadow: "0 0.04em 0 rgba(0,0,0,0.55)",
        transition: "font-size 180ms var(--ease-out-expo), color 120ms ease",
      };
    case "duo":
      return { color: index % 2 ? highlightColor : textColor, transform: active ? "scale(1.1)" : undefined, textShadow: "0 0.06em 0 rgba(0,0,0,0.6)" };
    case "gradient":
      return {
        backgroundImage: `linear-gradient(100deg, ${textColor}, ${highlightColor})`,
        WebkitBackgroundClip: "text",
        backgroundClip: "text",
        color: "transparent",
        filter: `drop-shadow(0 0.05em 0.08em rgba(0,0,0,${active ? 0.6 : 0.4}))`,
        transform: active ? "scale(1.06)" : undefined,
      };
    case "glow":
      return {
        color: active ? "#fff" : textColor,
        textShadow: active ? `0 0 0.06em #fff, 0 0 0.25em ${highlightColor}, 0 0 0.6em ${highlightColor}` : `0 0 0.2em ${highlightColor}66, ${softShadow}`,
      };
    case "sticker":
      return {
        color: active ? readableOn(highlightColor) : "#171B18",
        background: active ? highlightColor : "#F5F2EA",
        padding: "0.04em 0.26em",
        margin: "0.08em",
        borderRadius: "0.2em",
        boxShadow: "0.07em 0.09em 0 #0b0d0b",
        border: "0.045em solid #0b0d0b",
      };
    case "mono":
      return { color: active ? readableOn(highlightColor) : textColor, background: active ? highlightColor : "rgba(16,19,17,0.55)", padding: "0.02em 0.2em" };
  }
}

const styleClass: Record<CaptionStyleId, string> = {
  clean: "font-sans font-semibold leading-[1.22] tracking-[-0.01em]",
  punch: "font-condensed uppercase leading-[1] tracking-[0.005em]",
  highlight: "font-sans font-extrabold uppercase leading-[1.28] tracking-[-0.01em]",
  boxed: "font-sans font-semibold leading-[1.55] tracking-[-0.005em]",
  glass: "inline-block w-auto! max-w-full rounded-[0.9em] border border-white/20 bg-[rgba(20,24,21,0.5)] px-[0.85em] py-[0.5em] font-sans font-medium leading-snug backdrop-blur-md",
  editorial: "font-serif leading-[1.08] tracking-[-0.01em]",
  cinema: "font-sans font-medium leading-[1.3]",
  marker: "font-sans font-bold leading-[1.3] tracking-[-0.015em]",
  outline: "font-condensed uppercase leading-[1] tracking-[0.01em]",
  stacked: "font-condensed uppercase tracking-[0.005em]",
  duo: "font-sans font-black italic uppercase leading-[1.08] tracking-[-0.02em]",
  gradient: "font-sans font-black leading-[1.08] tracking-[-0.035em]",
  glow: "font-sans font-semibold uppercase leading-[1.25] tracking-[0.06em]",
  sticker: "font-sans font-extrabold leading-[1.6] tracking-[-0.01em]",
  mono: "font-mono font-medium leading-[1.45]",
};

const GLYPHS = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&*";

/** Shuffles through random glyphs, then resolves to the real word. */
function Decode({ word, delay, playing }: { word: string; delay: number; playing: boolean }) {
  const [frame, setFrame] = useState(playing ? -1 : 99);
  useEffect(() => {
    if (!playing) return;
    let n = -1;
    let id: number | undefined;
    const start = window.setTimeout(() => {
      id = window.setInterval(() => {
        n += 1;
        setFrame(n);
        if (n >= 6 && id) window.clearInterval(id);
      }, 50);
    }, delay);
    return () => {
      window.clearTimeout(start);
      if (id) window.clearInterval(id);
    };
  }, [delay, playing]);
  if (frame < 0) return <span style={{ opacity: 0 }}>{word}</span>;
  if (frame >= 6) return <>{word}</>;
  return <>{word.split("").map((ch, i) => (i < (frame / 6) * word.length ? ch : GLYPHS[(i * 7 + frame * 13) % GLYPHS.length])).join("")}</>;
}

/**
 * Live caption mock-up. Plays a line in chunks, highlighting the "spoken"
 * word, in the chosen style, animation, colour, size and position. Pauses
 * off-screen; under reduced motion it shows a finished, static frame.
 */
export function CaptionPreview({
  look,
  text = captionSampleLine,
  timeline,
  time,
  className,
  paused,
}: {
  look: CaptionLook;
  text?: string;
  /** Word timings in seconds. With `time`, captions follow that clock (e.g. a video) instead of their own. */
  timeline?: readonly { word: string; at: number }[];
  time?: number;
  className?: string;
  paused?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInViewport(ref);
  const reduced = usePrefersReducedMotion();
  const [tick, setTick] = useState(0);
  const synced = Boolean(timeline && time !== undefined);
  const size = chunkSizes[look.wordsPerLine];

  const chunks = useMemo(() => chunk(text.split(" "), size), [text, size]);
  const totalTicks = useMemo(() => chunks.reduce((n, c) => n + c.length + HOLD_TICKS, 0), [chunks]);

  const playing = synced ? !paused : inView && !reduced && !paused;
  useEffect(() => {
    if (!playing || synced) return;
    const id = window.setInterval(() => setTick((t) => (t + 1) % totalTicks), TICK_MS);
    return () => window.clearInterval(id);
  }, [playing, synced, totalTicks]);

  let words: string[];
  let activeWord: number;
  let chunkIndex: number;
  let delays: number[];
  let holdMs: number;
  if (synced && timeline) {
    // Spoken word = last word whose time has passed; chunks group words by the chosen words-per-line.
    const spoken = Math.max(0, timeline.findLastIndex((w) => w.at <= time!));
    chunkIndex = Math.floor(spoken / size);
    const slice = timeline.slice(chunkIndex * size, chunkIndex * size + size);
    words = slice.map((w) => w.word);
    activeWord = spoken - chunkIndex * size;
    delays = slice.map((w) => Math.max(0, (w.at - slice[0].at) * 1000));
    const next = timeline[chunkIndex * size + size];
    holdMs = ((next?.at ?? slice[slice.length - 1].at + 1.2) - slice[0].at) * 1000;
  } else {
    let t = tick % totalTicks;
    chunkIndex = 0;
    while (chunkIndex < chunks.length && t >= chunks[chunkIndex].length + HOLD_TICKS) {
      t -= chunks[chunkIndex].length + HOLD_TICKS;
      chunkIndex++;
    }
    words = chunks[Math.min(chunkIndex, chunks.length - 1)];
    activeWord = !playing ? 0 : Math.min(t, words.length - 1);
    delays = words.map((_, i) => i * TICK_MS);
    holdMs = (words.length + HOLD_TICKS) * TICK_MS;
  }
  const anim = entry[look.animation];
  const scale = captionSizes.find((s) => s.id === look.size)?.scale ?? 1;
  const animate = playing && !reduced; // never animate a static (paused / reduced-motion) frame

  const lineAnimation =
    !animate || anim.unit !== "line"
      ? undefined
      : look.animation === "push"
        ? `cap-fade 240ms ease-out both, cap-push ${holdMs}ms linear both`
        : `${anim.name} ${anim.ms}ms ${anim.ease} both`;

  return (
    <div
      ref={ref}
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 flex justify-center px-[7%] [container-type:inline-size]",
        look.position === "top" && "items-start pt-[16%]",
        look.position === "middle" && "items-center",
        look.position === "bottom" && "items-end pb-[18%]",
        className,
      )}
    >
      <p
        key={`${chunkIndex}-${look.animation}-${look.style}-${look.wordsPerLine}-${animate}`}
        className={cn("w-full text-center [perspective:600px]", styleClass[look.style])}
        style={{ fontSize: `${Math.min(baseSize[look.style] * scale, fitCap(look.style, words))}cqw`, animation: lineAnimation }}
      >
        {words.map((word, i) => {
          const delay = delays[i] ?? i * TICK_MS;
          const active = anim.highlight && i === activeWord;
          const letters = anim.unit === "letter" && look.animation !== "scramble";
          const wordMs = (delays[i + 1] ?? delay + TICK_MS) - delay;
          const letterGap = anim.letterStagger ?? Math.max(18, Math.floor(wordMs / Math.max(1, word.length)));
          return (
            <span key={i}>
              <span
                className={cn("inline-block whitespace-nowrap", look.animation === "flip" && "origin-bottom")}
                style={{
                  ...wordStyle(look, active, i),
                  animation: animate && anim.unit === "word" ? `${anim.name} ${anim.ms}ms ${anim.ease} ${delay}ms both` : undefined,
                  marginInline: "0.08em",
                  transition: "color 120ms ease, background-color 120ms ease",
                  ...(look.style === "sticker" ? { rotate: `${i % 2 ? 3 : -3}deg` } : null),
                }}
              >
                {look.animation === "scramble" ? (
                  <Decode word={word} delay={delay} playing={animate} />
                ) : letters && animate ? (
                  word.split("").map((ch, j) => (
                    <span
                      key={j}
                      className="inline-block"
                      style={{ animation: `${anim.name} ${look.animation === "typewriter" ? 1 : anim.ms}ms ${anim.ease} ${delay + j * letterGap}ms both` }}
                    >
                      {ch}
                    </span>
                  ))
                ) : (
                  word
                )}
              </span>
              {i < words.length - 1 && " "}
            </span>
          );
        })}
        {look.style === "mono" && (
          <span className="ml-[0.1em] inline-block w-[0.55em] animate-[mo-blink_1s_steps(1)_infinite]" style={{ background: look.textColor, height: "1em", verticalAlign: "-0.12em" }} />
        )}
      </p>
    </div>
  );
}
