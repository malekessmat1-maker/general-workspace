"use client";

import { type CSSProperties, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  type CaptionAnimationId,
  type CaptionFontId,
  type CaptionLookId,
  type CaptionPositionId,
  type CaptionSizeId,
  type CaptionStyleId,
  type WordsPerLineId,
  CAPTION_SAMPLE,
  CAPTION_WORD_MS,
  clampCaptionSpeed,
  captionSizes,
  fontFamily,
  isTemplateStyle,
} from "@/content/captions";
import { useInViewport, usePrefersReducedMotion } from "@/hooks/useMedia";
import { cn } from "@/lib/cn";
import { familyFor, templateSpecs, wordPaint } from "./templateSpecs";

export type CaptionLook = {
  style: CaptionStyleId;
  animation: CaptionAnimationId;
  textColor: string;
  highlightColor: string;
  size: CaptionSizeId;
  position: CaptionPositionId;
  wordsPerLine: WordsPerLineId;
  /** Speed multiplier (see captionSpeed); 1 when omitted. */
  speed?: number;
  /** Font override; "auto" or omitted keeps the look's own type. */
  font?: CaptionFontId;
};

const HOLD_TICKS = 3;
const chunkSizes: Record<WordsPerLineId, number> = { one: 1, few: 3, sentence: 6 };

/** Base font size per plain look, in container-query width units (templates size themselves). */
const baseSize: Record<CaptionLookId, number> = {
  punch: 13.5, clean: 11.5, boxed: 10.5, outline: 13.5, editorial: 12.5, mono: 10,
  highlight: 12.5, marker: 10.5, gradient: 13, glow: 11, stacked: 11.5, sticker: 10.5, glass: 9.5, cinema: 11, duo: 12.5,
};

/** Keeps the longest word in a line inside the frame (≈0.62em per character for the widest faces). */
const fitCap = (words: string[]) => 84 / (Math.max(...words.map((w) => w.length)) * 0.62);

/**
 * How each animation enters. `perWord` staggers in time with the spoken words; otherwise the whole
 * line animates. `none` means the line is simply on screen and the spoken-word decoration moves
 * (karaoke colour, underline sweep, highlight block).
 */
const entry: Record<CaptionAnimationId, { name: string; ms: number; ease: string; perWord: boolean }> = {
  pop: { name: "cap-pop", ms: 380, ease: "var(--ease-snap)", perWord: true },
  rise: { name: "cap-rise", ms: 460, ease: "var(--ease-out-expo)", perWord: true },
  karaoke: { name: "cap-fade", ms: 180, ease: "ease-out", perWord: false },
  typewriter: { name: "cap-type", ms: 300, ease: "steps(6, end)", perWord: true },
  bounce: { name: "cap-bounce", ms: 520, ease: "ease-out", perWord: true },
  slam: { name: "cap-slam", ms: 260, ease: "var(--ease-out-expo)", perWord: true },
  fade: { name: "cap-fade", ms: 520, ease: "ease-out", perWord: false },
  line: { name: "cap-line", ms: 560, ease: "var(--ease-out-expo)", perWord: false },
  wipe: { name: "cap-wipe", ms: 700, ease: "cubic-bezier(.65,0,.35,1)", perWord: false },
  slide: { name: "cap-slide", ms: 420, ease: "var(--ease-out-expo)", perWord: true },
  focus: { name: "cap-focus", ms: 620, ease: "ease-out", perWord: true },
  underline: { name: "none", ms: 0, ease: "linear", perWord: false },
  block: { name: "none", ms: 0, ease: "linear", perWord: false },
  flip: { name: "cap-flip", ms: 460, ease: "var(--ease-out-expo)", perWord: true },
};

/** Readable ink on top of a highlight colour. */
function inkOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#0B0B0C" : "#FFFFFF";
}

function chunk(words: string[], size: number): string[][] {
  const out: string[][] = [];
  for (let i = 0; i < words.length; i += size) out.push(words.slice(i, i + size));
  return out;
}

function wordStyle(style: CaptionLookId, look: CaptionLook, active: boolean, index = 0): CSSProperties {
  const { textColor, highlightColor } = look;
  const color = active ? highlightColor : textColor;
  switch (style) {
    case "punch":
      return {
        color,
        WebkitTextStroke: "0.09em #000",
        paintOrder: "stroke fill",
        textShadow: "0 0.08em 0 rgba(0,0,0,0.85)",
      };
    case "clean":
      return { color: active ? highlightColor : textColor, textShadow: "0 0.04em 0.3em rgba(0,0,0,0.65)" };
    case "boxed":
      return {
        color: active ? readableOn(highlightColor) : textColor,
        background: active ? highlightColor : "rgba(10,10,9,0.86)",
        padding: "0.08em 0.28em",
        borderRadius: "0.12em",
        boxDecorationBreak: "clone",
      };
    case "outline":
      return {
        color: active ? highlightColor : "transparent",
        WebkitTextStroke: `0.045em ${active ? highlightColor : textColor}`,
      };
    case "editorial":
      return { color, textShadow: "0 0.03em 0.25em rgba(0,0,0,0.5)" };
    case "highlight":
      return {
        color: active ? readableOn(highlightColor) : textColor,
        background: active ? highlightColor : "transparent",
        padding: "0 0.16em",
        borderRadius: "0.14em",
        WebkitTextStroke: active ? "0" : "0.07em #000",
        paintOrder: "stroke fill",
        textShadow: active ? "none" : "0 0.06em 0 rgba(0,0,0,0.6)",
        transition: "background-color 90ms ease, color 90ms ease",
      };
    case "marker":
      return {
        color: textColor,
        backgroundImage: `linear-gradient(transparent 58%, ${active ? highlightColor : "transparent"} 58%, ${active ? highlightColor : "transparent"} 92%, transparent 92%)`,
        textShadow: "0 0.04em 0.25em rgba(0,0,0,0.55)",
      };
    case "gradient":
      return {
        backgroundImage: `linear-gradient(100deg, ${textColor}, ${highlightColor})`,
        WebkitBackgroundClip: "text",
        backgroundClip: "text",
        color: "transparent",
        filter: `drop-shadow(0 0.06em 0 rgba(0,0,0,${active ? 0.55 : 0.35}))`,
        transform: active ? "scale(1.08)" : undefined,
      };
    case "glow":
      return {
        color: active ? "#fff" : textColor,
        textShadow: active
          ? `0 0 0.08em #fff, 0 0 0.3em ${highlightColor}, 0 0 0.7em ${highlightColor}, 0 0 1.2em ${highlightColor}`
          : `0 0 0.25em ${highlightColor}55`,
      };
    case "stacked":
      return {
        display: "block",
        color: active ? highlightColor : textColor,
        fontSize: active ? "1.55em" : "0.8em",
        lineHeight: 0.92,
        textShadow: "0 0.05em 0 rgba(0,0,0,0.7)",
        transition: "font-size 160ms var(--ease-out-expo), color 120ms ease",
      };
    case "sticker":
      return {
        color: active ? readableOn(highlightColor) : "#111",
        background: active ? highlightColor : "#fff",
        padding: "0.04em 0.24em",
        margin: "0.06em",
        borderRadius: "0.18em",
        boxShadow: "0.08em 0.1em 0 #111",
        border: "0.05em solid #111",
      };
    case "cinema":
      return { color: active ? "#FFE680" : "#FFD84D", textShadow: "0 0.06em 0.12em rgba(0,0,0,0.9), 0 0 0.4em rgba(0,0,0,0.5)" };
    case "duo":
      return {
        color: index % 2 ? highlightColor : textColor,
        WebkitTextStroke: "0.06em #000",
        paintOrder: "stroke fill",
        transform: active ? "scale(1.12) rotate(-2deg)" : undefined,
        textShadow: "0 0.07em 0 rgba(0,0,0,0.7)",
      };
    case "glass":
      return { color: active ? highlightColor : textColor };
    case "mono":
      return {
        color: active ? readableOn(highlightColor) : textColor,
        background: active ? highlightColor : "transparent",
        padding: "0 0.18em",
      };
  }
}

/** Picks black or white text for a solid background colour. */
export function readableOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.32 ? "#0d0d0b" : "#ffffff";
}

const styleClass: Record<CaptionLookId, string> = {
  cinema: "font-sans font-medium leading-[1.25]",
  duo: "font-display font-extrabold italic uppercase leading-[1.05] tracking-[-0.02em] [font-variation-settings:'wdth'_82]",
  highlight: "font-display font-extrabold uppercase leading-[1.15] tracking-[-0.01em] [font-variation-settings:'wdth'_80]",
  marker: "font-sans font-extrabold leading-[1.25] tracking-[-0.02em]",
  gradient: "font-display font-extrabold leading-[1.05] tracking-[-0.03em]",
  glow: "font-sans font-semibold uppercase leading-[1.2] tracking-[0.02em]",
  stacked: "font-display font-extrabold uppercase tracking-[-0.04em] [font-variation-settings:'wdth'_78]",
  sticker: "font-display font-bold leading-[1.5] tracking-[-0.01em]",
  glass: "inline-block w-auto! max-w-full rounded-full border border-white/25 bg-black/35 px-[0.9em] py-[0.45em] font-sans font-medium leading-snug backdrop-blur-md",
  punch: "font-display font-extrabold uppercase leading-[0.95] tracking-[-0.02em] [font-variation-settings:'wdth'_75]",
  clean: "font-sans font-semibold leading-[1.2] tracking-[-0.01em]",
  boxed: "font-sans font-bold leading-[1.45] tracking-[-0.01em]",
  outline: "font-display font-extrabold uppercase leading-[0.95] tracking-[-0.01em] [font-variation-settings:'wdth'_80]",
  editorial: "font-serif italic leading-[1.05]",
  mono: "font-mono font-medium leading-[1.4]",
};

/**
 * Live caption mock-up. Plays the sample line in chunks, highlighting the
 * "spoken" word, using the chosen style, animation, colour, size and position.
 * Pauses offscreen and renders a static frame under reduced motion.
 */
export function CaptionPreview({ look, text = CAPTION_SAMPLE, className, paused = false }: { look: CaptionLook; text?: string; className?: string; paused?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInViewport(ref);
  const reduced = usePrefersReducedMotion();
  const [tick, setTick] = useState(0);

  const speed = clampCaptionSpeed(look.speed ?? 1);
  const tickMs = CAPTION_WORD_MS / speed;
  const chunks = useMemo(() => chunk(text.split(" "), chunkSizes[look.wordsPerLine]), [text, look.wordsPerLine]);
  const totalTicks = useMemo(() => chunks.reduce((n, c) => n + c.length + HOLD_TICKS, 0), [chunks]);

  const playing = inView && !reduced && !paused;
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => setTick((t) => (t + 1) % totalTicks), tickMs);
    return () => window.clearInterval(id);
  }, [playing, totalTicks, tickMs]);

  // Locate the current chunk and spoken word for this tick.
  let t = tick % totalTicks;
  let chunkIndex = 0;
  while (chunkIndex < chunks.length && t >= chunks[chunkIndex].length + HOLD_TICKS) {
    t -= chunks[chunkIndex].length + HOLD_TICKS;
    chunkIndex++;
  }
  const words = chunks[Math.min(chunkIndex, chunks.length - 1)];
  const still = reduced || paused;
  const activeWord = still ? 0 : Math.min(t, words.length - 1);
  const anim = entry[look.animation];
  const decorated = look.animation === "underline" || look.animation === "block";

  // Highlight block: measure the spoken word so one block can glide between words.
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const [block, setBlock] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    if (look.animation !== "block") return;
    const el = wordRefs.current[activeWord];
    setBlock(el ? { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight } : null);
  }, [look.animation, activeWord, chunkIndex, look.style, look.size, look.wordsPerLine]);
  const scale = captionSizes.find((s) => s.id === look.size)?.scale ?? 1;
  const underline = (i: number): CSSProperties | null =>
    look.animation === "underline"
      ? {
          backgroundImage: `linear-gradient(${look.highlightColor}, ${look.highlightColor})`,
          backgroundRepeat: "no-repeat",
          backgroundPosition: "0 96%",
          backgroundSize: i <= activeWord ? "100% 0.11em" : "0% 0.11em",
          transition: `background-size ${Math.round(300 / speed)}ms var(--ease-out-expo), color 120ms ease`,
        }
      : null;
  const lineAnimation = anim.perWord || decorated || still ? undefined : `${anim.name} ${Math.round(anim.ms / speed)}ms ${anim.ease} both`;
  const wordAnimation = (i: number) => (anim.perWord && !still ? `${anim.name} ${Math.round(anim.ms / speed)}ms ${anim.ease} ${Math.round(i * tickMs)}ms both` : undefined);
  const blockSpan = look.animation === "block" && block && (
    <span
      aria-hidden
      className="absolute -z-10 rounded-[0.12em]"
      style={{ left: block.x - 4, top: block.y + block.h * 0.08, width: block.w + 8, height: block.h * 0.88, background: look.highlightColor, transition: `left ${Math.round(220 / speed)}ms var(--ease-out-expo), top ${Math.round(220 / speed)}ms var(--ease-out-expo), width ${Math.round(220 / speed)}ms var(--ease-out-expo)` }}
    />
  );

  const style = look.style;
  if (isTemplateStyle(style)) {
    const tpl = templateSpecs[style];
    // Stacked templates put a phrase's last word on its own line (one-word phrases alternate); line templates keep one line.
    const split = tpl.layout === "stack" ? (words.length > 1 ? words.length - 1 : chunkIndex % 2) : words.length;
    const lines = [words.slice(0, split), words.slice(split)];
    const specs = [tpl.lead, tpl.key ?? tpl.lead];
    // Keep every line inside the frame: phrases beside the speaker get ~60% of the width, centred ones ~86%.
    const room = tpl.side === "alternate" ? 60 : 86;
    const fit = Math.min(...lines.map((line, li) => (line.length ? room / (line.join(" ").length * specs[li].em * specs[li].scale) : Infinity)));
    const size = tpl.base * scale;
    const y = look.position === "top" ? 20 : look.position === "bottom" ? 84 : tpl.y;
    const right = tpl.side === "alternate" && chunkIndex % 2 === 1;
    // Editor Box: phrases alternate between a highlight box and a red dashed frame.
    const box: CSSProperties | null =
      tpl.box === "editor"
        ? chunkIndex % 2
          ? { border: "0.05em dashed #E5484D", padding: "0.1em 0.35em" }
          : { background: look.highlightColor, borderRadius: "0.14em", padding: "0.1em 0.35em" }
        : null;
    return (
      <div ref={ref} aria-hidden className={cn("pointer-events-none absolute inset-0 [container-type:size]", className)}>
        <div className={cn("absolute inset-x-0 flex -translate-y-1/2 px-[7%]", tpl.side === "center" ? "justify-center" : right ? "justify-end" : "justify-start")} style={{ top: `${y}%` }}>
          <p
            key={`${chunkIndex}-${look.animation}-${look.style}-${look.wordsPerLine}`}
            className={cn("relative flex flex-col items-center text-center leading-[1.04]", (look.animation === "wipe" || look.animation === "line") && "py-[0.12em]")}
            // Sized by height and width, so it reads the same in widescreen, square and portrait frames.
            style={{ fontSize: `min(${size.toFixed(2)}cqh, ${(size * 0.95).toFixed(2)}cqw, ${fit.toFixed(2)}cqw)`, animation: lineAnimation }}
          >
            {blockSpan}
            {lines.map((line, li) => {
              const spec = specs[li];
              return line.length ? (
                <span
                  key={li}
                  className="block whitespace-nowrap"
                  style={{
                    fontSize: `${spec.scale}em`,
                    fontFamily: familyFor(spec, look.font),
                    fontWeight: spec.weight,
                    fontStyle: spec.italic ? "italic" : undefined,
                    textTransform: spec.upper ? "uppercase" : undefined,
                    letterSpacing: spec.tracking,
                    marginTop: li ? "-0.04em" : undefined,
                    ...box,
                  }}
                >
                  {line.map((word, j) => {
                    const i = li ? split + j : j;
                    const coloured = tpl.activeHighlight && i === activeWord && look.animation !== "fade" && !decorated;
                    return (
                      <span key={i}>
                        <span
                          ref={(el) => {
                            wordRefs.current[i] = el;
                          }}
                          className="inline-block"
                          style={{
                            marginInline: "0.1em",
                            animation: wordAnimation(i),
                            opacity: look.animation === "karaoke" && !still && i > activeWord ? 0.4 : undefined,
                            transition: "opacity 120ms ease",
                            ...underline(i),
                          }}
                        >
                          <span
                            style={{
                              ...wordPaint(spec, look.textColor, look.highlightColor, { coloured, sheen: tpl.sheen, sheenDelay: i * 90 }),
                              ...(look.animation === "block" && i === activeWord ? { backgroundImage: "none", color: inkOn(look.highlightColor), filter: "none", textShadow: "none", WebkitTextStroke: "0", animation: "none" } : null),
                            }}
                          >
                            {word}
                          </span>
                        </span>
                        {j < line.length - 1 && " "}
                      </span>
                    );
                  })}
                </span>
              ) : null;
            })}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={ref}
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 flex justify-center px-[7%] [container-type:inline-size]",
        look.position === "top" && "items-start pt-[14%]",
        look.position === "middle" && "items-center",
        look.position === "bottom" && "items-end pb-[16%]",
        className,
      )}
    >
      <p
        key={`${chunkIndex}-${look.animation}-${look.style}-${look.wordsPerLine}`}
        className={cn("relative w-full text-center", (look.animation === "wipe" || look.animation === "line") && "py-[0.12em]", styleClass[style])}
        style={{
          fontSize: `${Math.min(baseSize[style] * scale, fitCap(words))}cqw`,
          // A creator's chosen font replaces the look's own; weight, case and effects stay.
          fontFamily: fontFamily(look.font),
          animation: lineAnimation,
        }}
      >
        {blockSpan}
        {words.map((word, i) => (
          <span key={i}>
            <span
              ref={(el) => {
                wordRefs.current[i] = el;
              }}
              className="inline-block whitespace-nowrap"
              style={{
                ...wordStyle(style, look, i === activeWord && look.animation !== "fade" && !decorated, i),
                ...(look.animation === "block" && i === activeWord ? { color: inkOn(look.highlightColor), WebkitTextStroke: "0", textShadow: "none" } : null),
                ...underline(i),
                animation: wordAnimation(i),
                marginInline: "0.09em",
                ...(look.animation === "underline" ? null : { transition: "color 120ms ease, background-color 120ms ease, font-size 160ms ease" }),
                ...(style === "sticker" ? { rotate: `${i % 2 ? 3 : -3}deg` } : null),
              }}
            >
              {word}
            </span>
            {i < words.length - 1 && " "}
          </span>
        ))}
        {style === "mono" && (
          <span className="ml-[0.1em] inline-block w-[0.55em] animate-[mo-blink_1s_steps(1)_infinite]" style={{ background: look.textColor, height: "1em", verticalAlign: "-0.12em" }} />
        )}
      </p>
    </div>
  );
}
