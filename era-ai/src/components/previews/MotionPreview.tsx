import type { CSSProperties, ReactNode } from "react";
import { BarChart3, Flame, Heart, Sparkles } from "lucide-react";
import type { MotionElementId } from "@/content/motion";
import { mediaClips, type StockClip } from "@/content/stock";
import { Monitor } from "./Monitor";
import { VideoLayer } from "./VideoLayer";
import { cn } from "@/lib/cn";

type Colors = readonly [string, string, string, string];

const LOOP = "4.2s";

/** Shorthand for a looping CSS animation with a delay. */
function a(name: string, delay = 0, ease = "var(--ease-out-expo)"): CSSProperties {
  return { animation: `${name} ${LOOP} ${ease} ${delay}s infinite both` };
}

/** Real sample edit used where a technique needs a matte we can't fake honestly (text behind subject). */
const walkSample: StockClip = { id: "walk", src: "/samples/walk.mp4", poster: "/samples/walk.jpg", alt: "", source: "", hasWebm: true };

/** Which footage sits behind each element; `null` = full-motion stage (no footage). */
const footageFor: Record<MotionElementId, StockClip | null> = {
  "icon-pops": mediaClips.presenterClose,
  callouts: mediaClips.captionTest,
  stickers: mediaClips.presenterClose,
  "lower-thirds": mediaClips.captionTest,
  "kinetic-type": null,
  "data-viz": null,
  "shape-transitions": mediaClips.captionTest,
  "logo-reveal": null,
  "tracked-labels": mediaClips.presenterWide,
  "split-screen": mediaClips.captionTest,
  "screen-inserts": mediaClips.presenterWide,
  "text-behind": walkSample,
};

/**
 * Looping example of one motion element on real footage (or on a flat stage
 * for full-motion pieces). Colours come from the selected palette via CSS
 * variables (--p primary, --s secondary, --b background, --h highlight), so
 * examples recolour live in the Style Test. Un-animated state = finished frame.
 */
export function MotionPreview({
  element,
  colors = ["#233D32", "#DAC898", "#171B18", "#F5F2EA"],
  ratio = "4/5",
  paused,
  className,
  children,
}: {
  element: MotionElementId;
  colors?: Colors;
  ratio?: "4/5" | "9/16" | "16/9" | "1/1";
  /** Freeze footage (grids show stills until selected or hovered). */
  paused?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const vars = { "--p": colors[0], "--s": colors[1], "--b": colors[2], "--h": colors[3] } as CSSProperties;
  const clip = footageFor[element];
  return (
    <Monitor
      ratio={ratio}
      stage={!clip}
      video={clip ?? undefined}
      videoPaused={paused}
      className={cn("[container-type:size]", className)}
      style={{ ...vars, ...(!clip ? { background: "var(--b)" } : null) }}
    >
      <div aria-hidden className={cn("absolute inset-0", paused && "anim-freeze")}>
        {examples[element]}
      </div>
      {children}
    </Monitor>
  );
}

const chip = "font-sans font-semibold leading-none";

const examples: Record<MotionElementId, ReactNode> = {
  "icon-pops": (
    <>
      <span className="absolute left-[10%] top-[20%] flex size-[16cqw] items-center justify-center rounded-full bg-[var(--h)] text-[var(--p)] shadow-[0_2cqw_5cqw_rgba(0,0,0,0.35)]" style={a("mo-pop", 0.1)}>
        <Heart className="size-1/2" fill="currentColor" strokeWidth={0} />
      </span>
      <span className="absolute right-[12%] top-[30%] flex size-[13cqw] items-center justify-center rounded-full bg-[var(--s)] text-[var(--b)] shadow-[0_2cqw_5cqw_rgba(0,0,0,0.35)]" style={a("mo-pop", 0.55)}>
        <Flame className="size-1/2" fill="currentColor" strokeWidth={0} />
      </span>
      <span className="absolute left-[18%] top-[48%] flex size-[11cqw] items-center justify-center rounded-full bg-[var(--p)] text-[var(--h)] shadow-[0_2cqw_5cqw_rgba(0,0,0,0.35)]" style={a("mo-pop", 1)}>
        <Sparkles className="size-1/2" />
      </span>
    </>
  ),
  callouts: (
    <>
      <svg viewBox="0 0 100 125" className="absolute inset-0 size-full" preserveAspectRatio="none">
        <ellipse cx="58" cy="40" rx="24" ry="19" fill="none" stroke="var(--s)" strokeWidth="1.6" strokeLinecap="round" pathLength={120} strokeDasharray="120" transform="rotate(-6 58 40)" style={a("mo-draw", 0.1)} />
        <path d="M20 92 C24 76, 30 68, 40 60" fill="none" stroke="var(--s)" strokeWidth="1.6" strokeLinecap="round" pathLength={120} strokeDasharray="120" style={a("mo-draw", 0.7)} />
        <path d="M33 59 L41 59 L38 67" fill="none" stroke="var(--s)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" pathLength={120} strokeDasharray="120" style={a("mo-draw", 0.9)} />
      </svg>
      <span className={cn(chip, "absolute bottom-[14%] left-[8%] rounded-full bg-[var(--s)] px-[3cqw] py-[1.8cqw] text-[4.6cqw] text-[var(--b)]")} style={a("mo-pop", 1.1)}>
        watch this
      </span>
    </>
  ),
  stickers: (
    <>
      <span className="absolute left-[8%] top-[16%] rounded-[1.6cqw] bg-[var(--h)] px-[3cqw] py-[2cqw] font-condensed text-[10cqw] uppercase leading-none text-[var(--b)] shadow-[0.8cqw_1cqw_0_rgba(0,0,0,0.55)]" style={{ ...a("mo-pop", 0.1), rotate: "-5deg" }}>
        3× faster
      </span>
      <span className={cn(chip, "absolute right-[10%] top-[36%] rounded-full bg-[var(--s)] px-[2.6cqw] py-[1.6cqw] font-mono text-[3.6cqw] uppercase tracking-[0.08em] text-[var(--b)]")} style={{ ...a("mo-pop", 0.6), rotate: "4deg" }}>
        Day 01
      </span>
    </>
  ),
  "lower-thirds": (
    <div className="absolute bottom-[16%] left-[7%] w-[72%] overflow-hidden">
      <div style={a("mo-slide-in", 0)}>
        <div className="h-[0.9cqw] w-[24%] bg-[var(--s)]" />
        <div className="bg-[var(--h)] px-[4cqw] py-[2.6cqw] text-[var(--b)]">
          <p className="font-sans text-[6cqw] font-semibold leading-none tracking-[-0.02em]">Jordan Ellis</p>
          <p className="mt-[1.4cqw] font-mono text-[3cqw] uppercase tracking-[0.1em] opacity-70">Host · The Long Game</p>
        </div>
      </div>
    </div>
  ),
  "kinetic-type": (
    <div className="absolute inset-0 flex flex-col items-start justify-center gap-[1cqh] px-[9%] font-condensed uppercase leading-[0.88]">
      <span className="text-[min(22cqw,20cqh)] text-[var(--h)]" style={a("cap-rise", 0)}>Make</span>
      <span className="text-[min(30cqw,26cqh)] text-[var(--s)]" style={a("cap-slam", 0.3)}>it</span>
      <span className="text-[min(22cqw,20cqh)] text-[var(--h)]" style={a("cap-rise", 0.6)}>move.</span>
    </div>
  ),
  "data-viz": (
    <div className="absolute inset-[10%] flex flex-col text-[var(--h)]">
      <p className="font-sans text-[16cqw] font-semibold leading-none tracking-[-0.04em] [counter-reset:n_var(--n)] after:content-[counter(n)_'%']" style={{ animation: `mo-count ${LOOP} ease-out infinite`, ["--n" as string]: 98 }} />
      <p className="mt-[2cqw] font-mono text-[3.4cqw] uppercase tracking-[0.1em] opacity-60">Watch time, week on week</p>
      <div className="mt-auto flex h-[46%] items-end gap-[3cqw] border-b border-[var(--h)]/25">
        {[0.35, 0.5, 0.42, 0.68, 0.8, 1].map((h, i) => (
          <span key={i} className="flex-1 origin-bottom rounded-t-[1cqw]" style={{ height: `${h * 100}%`, background: i === 5 ? "var(--s)" : "color-mix(in srgb, var(--h) 30%, transparent)", ...a("mo-grow", i * 0.08) }} />
        ))}
      </div>
    </div>
  ),
  "shape-transitions": (
    <div className="absolute inset-0 overflow-hidden" style={{ animation: `mo-wipe ${LOOP} cubic-bezier(.7,0,.2,1) infinite both` }}>
      <VideoLayer clip={mediaClips.presenterWide} className="absolute inset-0 size-full object-cover" />
      <span className="absolute inset-0 ring-[2cqw] ring-inset ring-[var(--s)]" />
    </div>
  ),
  "logo-reveal": (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-[5cqw] text-[var(--h)]">
      <span className="relative flex size-[32cqw] items-center justify-center">
        <svg viewBox="0 0 100 100" className="absolute inset-0 size-full">
          <circle cx="50" cy="50" r="46" fill="none" stroke="var(--s)" strokeWidth="2" pathLength={120} strokeDasharray="120" style={a("mo-draw", 0)} />
        </svg>
        <span className="font-serif text-[16cqw] leading-none" style={a("mo-pop", 0.5)}>N</span>
      </span>
      <span className="font-mono text-[4cqw] uppercase tracking-[0.4em]" style={a("cap-focus", 0.9)}>northwind</span>
    </div>
  ),
  "tracked-labels": (
    <div className="absolute left-[38%] top-[34%]" style={{ animation: "mo-track 8.4s ease-in-out infinite" }}>
      <span className="block size-[3cqw] rounded-full border-[0.6cqw] border-[var(--h)] bg-[var(--s)]" />
      <span className="absolute left-[2cqw] top-[1.4cqw] block h-px w-[12cqw] origin-left rotate-[-28deg] bg-[var(--h)]" />
      <span className={cn(chip, "absolute left-[12cqw] top-[-6cqw] whitespace-nowrap rounded-[1cqw] bg-[var(--h)] px-[2.6cqw] py-[1.6cqw] text-[3.8cqw] text-[var(--b)]")} style={a("mo-pop", 0.3)}>
        Jordan · producer
      </span>
    </div>
  ),
  "split-screen": (
    <div className="absolute inset-0 grid grid-rows-2 gap-[1.2cqw] bg-[var(--s)]">
      <div className="relative overflow-hidden" style={a("mo-slide-in", 0)}>
        <VideoLayer clip={mediaClips.captionTest} className="absolute inset-0 size-full object-cover" />
        <span className={cn(chip, "absolute bottom-[8%] left-[6%] rounded-full bg-black/55 px-[2.4cqw] py-[1.2cqw] text-[3.4cqw] text-white")}>Host</span>
      </div>
      <div className="relative overflow-hidden" style={{ ...a("mo-slide-in", 0.15), animationDirection: "reverse" }}>
        <VideoLayer clip={mediaClips.presenterClose} className="absolute inset-0 size-full object-cover" />
        <span className={cn(chip, "absolute bottom-[8%] left-[6%] rounded-full bg-black/55 px-[2.4cqw] py-[1.2cqw] text-[3.4cqw] text-white")}>Guest</span>
      </div>
    </div>
  ),
  "screen-inserts": (
    <div className="absolute right-[8%] top-[12%] w-[44%]" style={a("cap-rise", 0.1)}>
      <div className="rounded-[3.4cqw] border-[1cqw] border-[#0d0f0d] bg-[var(--h)] p-[2.6cqw] shadow-[0_4cqw_9cqw_rgba(0,0,0,0.5)]">
        <div className="flex items-center gap-[2cqw]">
          <span className="size-[5cqw] rounded-full bg-[var(--p)]" />
          <span className="text-[3.4cqw] font-semibold text-[var(--b)]">Episode 42</span>
        </div>
        <div className="mt-[2.4cqw] flex aspect-[4/3] items-end rounded-[1.6cqw] bg-[var(--s)] p-[2cqw]">
          <BarChart3 className="size-[7cqw] text-[var(--b)]" />
        </div>
        <div className="mt-[2.4cqw] space-y-[1.4cqw]">
          <span className="block h-[1.6cqw] w-full rounded-full bg-[var(--b)]/20" />
          <span className="block h-[1.6cqw] w-2/3 rounded-full bg-[var(--b)]/20" />
        </div>
      </div>
    </div>
  ),
  // The sample is a real edit with the headline matted behind the subject.
  "text-behind": null,
};
