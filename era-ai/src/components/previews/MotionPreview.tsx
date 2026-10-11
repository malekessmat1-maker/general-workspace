import type { CSSProperties, ReactNode } from "react";
import { BarChart3, Heart, MessageCircle, Sparkles, Star, Zap } from "lucide-react";
import type { MotionElementId } from "@/content/motion";
import { LogoMark } from "@/components/brand/Logo";
import { Monitor, Subject } from "./Monitor";
import { cn } from "@/lib/cn";

type Colors = readonly [string, string, string, string];

const LOOP = "3.6s";

/** Shorthand for a looping CSS animation with a delay. */
function a(name: string, delay = 0, extra = ""): CSSProperties {
  return { animation: `${name} ${LOOP} var(--ease-out-expo) ${delay}s infinite ${extra}`.trim() };
}

/**
 * Looping example of one motion element over a stand-in shot. Colours come from
 * the selected palette via CSS variables (--p primary, --s secondary,
 * --b background, --h highlight), so examples recolour live in the Style Test.
 */
export function MotionPreview({
  element,
  colors = ["#FF5A1F", "#FFC857", "#12110F", "#F3F0E8"],
  ratio = "4/5",
  className,
  children,
}: {
  element: MotionElementId;
  colors?: Colors;
  ratio?: "4/5" | "9/16" | "16/9" | "1/1";
  className?: string;
  children?: ReactNode;
}) {
  const vars = { "--p": colors[0], "--s": colors[1], "--b": colors[2], "--h": colors[3] } as CSSProperties;
  const fullFrame = ["kinetic-type", "data-viz", "shape-transitions", "logo-reveal"].includes(element);
  return (
    <Monitor
      ratio={ratio}
      plate={fullFrame ? "studio" : "dusk"}
      subject={!fullFrame && element !== "text-behind" && element !== "split-screen" && element !== "tracked-labels"}
      className={cn("[container-type:size]", className)}
      style={{ ...vars, ...(fullFrame ? { background: "var(--b)" } : null) }}
    >
      <div aria-hidden className="absolute inset-0">
        {examples[element]}
      </div>
      {children}
    </Monitor>
  );
}

const Pop = ({ children, style, className }: { children: ReactNode; style?: CSSProperties; className?: string }) => (
  <span className={cn("absolute flex items-center justify-center rounded-full", className)} style={style}>
    {children}
  </span>
);

const examples: Record<MotionElementId, ReactNode> = {
  "icon-pops": (
    <>
      <Pop className="left-[12%] top-[22%] size-[22cqw] bg-[var(--p)] text-[var(--b)]" style={a("mo-pop", 0)}>
        <Heart className="size-1/2" fill="currentColor" />
      </Pop>
      <Pop className="right-[12%] top-[16%] size-[18cqw] bg-[var(--s)] text-[var(--b)]" style={a("mo-pop", 0.35)}>
        <Zap className="size-1/2" fill="currentColor" />
      </Pop>
      <Pop className="right-[18%] top-[42%] size-[14cqw] bg-[var(--h)] text-[var(--b)]" style={a("mo-pop", 0.7)}>
        <Star className="size-1/2" fill="currentColor" />
      </Pop>
    </>
  ),
  callouts: (
    <svg viewBox="0 0 100 125" className="absolute inset-0 size-full" preserveAspectRatio="none">
      <ellipse cx="50" cy="55" rx="24" ry="22" fill="none" stroke="var(--p)" strokeWidth="2.2" strokeLinecap="round" pathLength={120} strokeDasharray="120" style={a("mo-draw", 0)} />
      <path d="M86 18 C78 26, 76 30, 72 36" fill="none" stroke="var(--s)" strokeWidth="2.2" strokeLinecap="round" pathLength={120} strokeDasharray="120" style={a("mo-draw", 0.4)} />
      <path d="M66 32 L72 37 L74 29" fill="none" stroke="var(--s)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" pathLength={120} strokeDasharray="120" style={a("mo-draw", 0.6)} />
    </svg>
  ),
  stickers: (
    <>
      <span
        className="absolute left-[10%] top-[18%] rounded-[0.4em] bg-[var(--p)] px-[0.5em] py-[0.25em] font-display text-[11cqw] font-extrabold uppercase leading-none text-[var(--b)] shadow-[0_0.12em_0_rgba(0,0,0,0.5)]"
        style={{ ...a("mo-pop", 0), rotate: "-6deg" }}
      >
        3× faster
      </span>
      <span
        className="absolute right-[10%] top-[34%] rounded-full bg-[var(--h)] px-[0.6em] py-[0.3em] font-mono text-[6cqw] font-semibold uppercase leading-none text-[var(--b)]"
        style={{ ...a("mo-pop", 0.45), rotate: "5deg" }}
      >
        Day 01
      </span>
    </>
  ),
  "lower-thirds": (
    <div className="absolute bottom-[14%] left-[8%] overflow-hidden" style={{ width: "70%" }}>
      <div style={a("mo-slide-in", 0)}>
        <div className="h-[1.2cqw] w-[30%] bg-[var(--p)]" />
        <div className="bg-[var(--h)] px-[4cqw] py-[2.4cqw] text-[var(--b)]">
          <p className="font-display text-[7cqw] font-bold leading-none tracking-tight">Your Name</p>
          <p className="mt-[1.2cqw] font-mono text-[3.4cqw] uppercase tracking-wider opacity-70">Host · @yourchannel</p>
        </div>
      </div>
    </div>
  ),
  "kinetic-type": (
    <div className="absolute inset-0 flex flex-col items-start justify-center gap-[1cqw] px-[9%] font-display font-extrabold uppercase leading-[0.85] tracking-[-0.04em] [font-variation-settings:'wdth'_75]">
      <span className="text-[min(20cqw,19cqh)] text-[var(--h)]" style={a("cap-rise", 0, "both")}>Make</span>
      <span className="text-[min(26cqw,24cqh)] text-[var(--p)]" style={a("cap-slam", 0.25, "both")}>it</span>
      <span className="text-[min(20cqw,19cqh)] text-[var(--h)]" style={a("cap-rise", 0.5, "both")}>move.</span>
    </div>
  ),
  "data-viz": (
    <div className="absolute inset-[10%] flex flex-col">
      <p className="font-display text-[15cqw] font-bold leading-none text-[var(--h)] [counter-reset:n_var(--n)] after:content-[counter(n)_'%']" style={{ animation: `mo-count ${LOOP} ease-out infinite`, ["--n" as string]: 98 }} />
      <p className="mt-[2cqw] font-mono text-[3.6cqw] uppercase tracking-wider text-[var(--h)] opacity-60">Watch time, week on week</p>
      <div className="mt-auto flex h-[48%] items-end gap-[3cqw]">
        {[0.35, 0.5, 0.42, 0.68, 0.8, 1].map((h, i) => (
          <span
            key={i}
            className="flex-1 origin-bottom rounded-t-[1cqw]"
            style={{ height: `${h * 100}%`, background: i === 5 ? "var(--p)" : "var(--s)", ...a("mo-grow", i * 0.08) }}
          />
        ))}
      </div>
    </div>
  ),
  "shape-transitions": (
    <>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="font-display text-[14cqw] font-bold text-[var(--h)]">Scene A</span>
      </div>
      <div className="absolute inset-0 flex items-center justify-center bg-[var(--p)]" style={{ animation: `mo-wipe ${LOOP} cubic-bezier(.7,0,.2,1) infinite` }}>
        <span className="font-display text-[14cqw] font-bold text-[var(--b)]">Scene B</span>
      </div>
    </>
  ),
  "logo-reveal": (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-[4cqw] text-[var(--h)]">
      <span className="relative flex size-[34cqw] items-center justify-center">
        <span className="absolute inset-0 rounded-full border-[0.8cqw] border-dashed border-[var(--p)]" style={{ animation: "mo-spin 6s linear infinite" }} />
        <span style={a("mo-pop", 0.1)} className="flex">
          <LogoMark className="size-[20cqw]" />
        </span>
      </span>
      <span className="font-mono text-[4.5cqw] uppercase tracking-[0.3em]" style={a("cap-type", 0.5, "both")}>
        Your logo
      </span>
    </div>
  ),
  "tracked-labels": (
    <>
      <div className="absolute bottom-0 left-[4%] w-[48%]" style={{ animation: `mo-track 7.2s ease-in-out infinite` }}>
        <Subject className="relative! left-0! w-full! translate-x-0!" />
        <span className="absolute left-[62%] top-[2%] flex items-center gap-[1.5cqw] whitespace-nowrap">
          <span className="block h-px w-[10cqw] bg-[var(--h)]" />
          <span className="rounded-[1cqw] bg-[var(--p)] px-[2.4cqw] py-[1.2cqw] font-mono text-[4cqw] font-semibold uppercase text-[var(--b)]">Coach · 12 yrs</span>
        </span>
      </div>
    </>
  ),
  "split-screen": (
    <div className="absolute inset-0 grid grid-rows-2 gap-[1.6cqw] bg-[var(--p)]">
      <div className="plate-coast relative overflow-hidden" style={a("mo-slide-in", 0)}>
        <Subject className="w-[55%]" />
      </div>
      <div className="plate-dusk relative overflow-hidden" style={{ ...a("mo-slide-in", 0.15), animationDirection: "reverse" }}>
        <Subject className="w-[55%]" />
      </div>
    </div>
  ),
  "screen-inserts": (
    <div className="absolute left-1/2 top-[12%] w-[46%] -translate-x-1/2" style={a("cap-rise", 0, "both")}>
      <div className="rounded-[4cqw] border-[1.2cqw] border-[#111] bg-[var(--h)] p-[3cqw] shadow-[0_4cqw_8cqw_rgba(0,0,0,0.45)]">
        <div className="flex items-center gap-[2cqw]">
          <span className="size-[6cqw] rounded-full bg-[var(--p)]" />
          <span className="h-[2cqw] w-1/2 rounded-full bg-[var(--b)]/30" />
        </div>
        <div className="mt-[3cqw] aspect-[4/3] rounded-[2cqw] bg-[var(--s)]" />
        <div className="mt-[3cqw] space-y-[1.6cqw]">
          <span className="block h-[1.8cqw] w-full rounded-full bg-[var(--b)]/25" />
          <span className="block h-[1.8cqw] w-3/4 rounded-full bg-[var(--b)]/25" />
        </div>
        <div className="mt-[3cqw] flex gap-[2cqw] text-[var(--b)]/60">
          <Heart className="size-[5cqw]" />
          <MessageCircle className="size-[5cqw]" />
          <BarChart3 className="size-[5cqw]" />
        </div>
      </div>
    </div>
  ),
  "text-behind": (
    <>
      <span
        className="absolute inset-x-0 top-[18%] text-center font-display text-[min(26cqw,30cqh)] font-extrabold uppercase leading-none tracking-[-0.05em] text-[var(--p)] [font-variation-settings:'wdth'_75]"
        style={a("cap-rise", 0, "both")}
      >
        Bold
      </span>
      <Subject />
      <Sparkles className="absolute right-[12%] top-[12%] size-[8cqw] text-[var(--h)]" style={a("mo-pop", 0.4)} />
    </>
  ),
};
