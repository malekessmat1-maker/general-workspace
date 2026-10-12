import type { CSSProperties, ReactNode } from "react";
import type { LookId } from "@/content/looks";
import { cn } from "@/lib/cn";
import { proScenes } from "./scenesPro";

const L = "4.8s";
const anim = (name: string, delay = 0, rest = "var(--ease-out-expo) infinite"): CSSProperties => ({
  animation: `${name} ${L} ${rest}`,
  animationDelay: `${delay}s`,
});

/**
 * A live 16:9 example of one Look. Pure CSS/SVG so a whole gallery can loop
 * cheaply; `still` freezes it (used in the hero wall). Under reduced motion all
 * scenes show their finished frame.
 */
export function LookScene({ id, className, still }: { id: LookId; className?: string; still?: boolean }) {
  return (
    <div
      aria-hidden
      className={cn("relative isolate aspect-video overflow-hidden [container-type:size]", still && "[&_*]:[animation-play-state:paused]", className)}
    >
      {scenes[id]}
    </div>
  );
}

const Cursor = ({ style, className }: { style?: CSSProperties; className?: string }) => (
  <svg viewBox="0 0 24 24" className={cn("absolute size-[4.5cqw] drop-shadow", className)} style={style}>
    <path d="M4 2l15 9-7 1.5L9 20z" fill="#111" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
  </svg>
);

const Grain = () => <div className="grain pointer-events-none absolute inset-0" />;

const baseScenes: Partial<Record<LookId, ReactNode>> = {
  "single-line": (
    <div className="absolute inset-0 flex items-center justify-center bg-black">
      <span className="absolute left-1/2 top-[14%] size-[3.4cqw] -translate-x-1/2 rounded-full bg-white" style={anim("lk-dot", 0, "ease-in-out infinite")} />
      <svg viewBox="0 0 200 100" className="absolute left-1/2 top-1/2 w-[62%] -translate-x-1/2 -translate-y-1/2" fill="none">
        <rect x="4" y="4" width="192" height="92" rx="8" stroke="#fff" strokeWidth="1.6" pathLength={120} strokeDasharray="120" style={anim("mo-draw")} />
        <rect x="20" y="16" width="160" height="68" rx="4" stroke="#fff" strokeOpacity=".6" strokeWidth="1" />
        <ellipse cx="100" cy="50" rx="34" ry="24" stroke="#fff" strokeWidth="1.6" />
      </svg>
      <span className="relative font-sans text-[6.5cqw] font-semibold tracking-tight text-white">$100</span>
    </div>
  ),
  "engraved-sun": (
    <div className="absolute inset-0 bg-[#F7F5F0]">
      <div className="absolute left-1/2 top-[58%] size-[60cqw] -translate-x-1/2 -translate-y-1/2" style={{ animation: "lk-rays 24s linear infinite" }}>
        {Array.from({ length: 14 }, (_, i) => (
          <span key={i} className="absolute left-1/2 top-0 h-[7%] w-[0.9cqw] origin-[50%_calc(30cqw)] -translate-x-1/2 rounded-full bg-[#5B3FD9]" style={{ rotate: `${(360 / 14) * i}deg` }} />
        ))}
      </div>
      <div className="absolute left-1/2 top-[58%] size-[34cqw] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full bg-[#C9B8FF]">
        <div
          className="absolute bottom-0 left-1/2 h-[78%] w-[62%] -translate-x-1/2 rounded-t-[45%]"
          style={{ background: "repeating-linear-gradient(115deg, #1b1b1b 0 1.2px, transparent 1.2px 4px)", maskImage: "radial-gradient(circle at 50% 22%, #000 16%, transparent 17%), linear-gradient(#000, #000)", maskSize: "100% 100%, 100% 58%", maskPosition: "0 0, 0 100%", maskRepeat: "no-repeat" }}
        />
      </div>
      <Grain />
    </div>
  ),
  "word-ladder": (
    <div className="absolute inset-0 overflow-hidden bg-[#FFF7E8]">
      <div className="absolute inset-x-0 top-1/2 h-[1em] -translate-y-1/2 text-[8cqw] leading-none">
        <div className="pl-[30%] font-display font-bold tracking-tight" style={anim("lk-ladder", 0, "cubic-bezier(.7,0,.2,1) infinite")}>
          {["Idea", "Script", "Design", "Motion", "Idea", "Script", "Design", "Motion", "Idea"].map((w, i) => (
            <p key={i} className="h-[1em] text-[#E3A008]">{w}</p>
          ))}
        </div>
      </div>
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(#FFF7E8_8%,transparent_40%,transparent_60%,#FFF7E8_92%)]" />
      <span className="absolute left-[20%] top-1/2 -translate-y-1/2 text-[6cqw] font-bold text-[#E3A008]">→</span>
    </div>
  ),
  "soft-minimal": (
    <div className="absolute inset-0 bg-[#EEF0F3]">
      <div className="absolute left-1/2 top-[14%] h-[64%] w-[56%] -translate-x-1/2 rounded-[2cqw] bg-white p-[2.5cqw] shadow-[0_3cqw_6cqw_rgba(15,23,42,0.12)]" style={anim("lk-card-in")}>
        <div className="flex gap-[1cqw]">{["#E5E7EB", "#E5E7EB", "#E5E7EB"].map((c, i) => <span key={i} className="size-[1.4cqw] rounded-full" style={{ background: c }} />)}</div>
        <div className="mt-[3cqw] h-[2.2cqw] w-2/3 rounded-full bg-[#E5E7EB]" />
        <div className="mt-[1.5cqw] h-[2.2cqw] w-1/2 rounded-full bg-[#F1F2F4]" />
        <div className="absolute bottom-[3cqw] right-[3cqw] rounded-full bg-[#3A86FF] px-[2.4cqw] py-[1.1cqw] text-[1.8cqw] font-medium text-white">Continue</div>
      </div>
      <Cursor className="left-[66%] top-[66%]" style={anim("lk-cursor")} />
    </div>
  ),
  "desk-collage": (
    <div className="absolute inset-0 bg-[#2A2826]" style={{ backgroundImage: "radial-gradient(70% 70% at 50% 40%, #3a3734, #1c1b19)" }}>
      <div className="absolute left-[12%] top-[16%] h-[66%] w-[40%] rotate-[-4deg] bg-[#C8C2B4] shadow-lg" />
      <div className="absolute left-[46%] top-[22%] h-[50%] w-[34%] rotate-[5deg] bg-[#E9E4D8] shadow-lg" />
      <svg viewBox="0 0 120 70" className="absolute left-[18%] top-[26%] w-[56%]" fill="none" stroke="#2b2b2b" strokeWidth="1.6">
        <circle cx="28" cy="48" r="16" /><circle cx="92" cy="48" r="16" />
        <path d="M28 48l22-26h30l12 26M50 22l14 26h28M64 48L80 22" />
        <rect x="40" y="6" width="14" height="14" fill="#C8C2B4" /><rect x="56" y="6" width="14" height="14" fill="#C8C2B4" />
      </svg>
      <span className="absolute right-[10%] top-[56%] border-[0.6cqw] border-[#C1272D] px-[1.6cqw] py-[0.4cqw] font-mono text-[3.4cqw] font-bold tracking-widest text-[#C1272D]" style={anim("lk-stamp")}>
        CONFIRMED
      </span>
      <Grain />
    </div>
  ),
  "creator-highlight": (
    <div className="absolute inset-0 bg-[linear-gradient(90deg,#0d3b1f,#14532d_40%,#22c55e_70%,#064e3b)]">
      <div className="absolute inset-y-0 right-[12%] w-[18%] bg-[repeating-linear-gradient(90deg,rgba(255,255,255,0.18)_0_2px,transparent_2px_14px)]" />
      <svg viewBox="0 0 200 220" className="absolute bottom-0 left-[28%] w-[42%]" preserveAspectRatio="xMidYMax meet">
        <ellipse cx="100" cy="72" rx="40" ry="46" fill="#d7b49e" />
        <path d="M58 60c4-34 80-40 86 4-10-14-40-20-86-4z" fill="#e8d3a0" />
        <path d="M14 220c6-60 40-90 86-90s80 30 86 90z" fill="#0f2a1f" />
      </svg>
      <div className="absolute inset-x-0 bottom-[12%] h-[8cqw] text-center font-display text-[6.4cqw] font-extrabold leading-none text-white [text-shadow:0_0.3cqw_0_#000]">
        <span className="absolute inset-x-0" style={anim("lk-word", 0, "steps(1) infinite")}>honestly</span>
        <span className="absolute inset-x-0 opacity-0" style={anim("lk-word", 1.6, "steps(1) infinite")}>accidentally</span>
        <span className="absolute inset-x-0 opacity-0" style={anim("lk-word", 3.2, "steps(1) infinite")}>changed</span>
      </div>
    </div>
  ),
  "selection-grid": (
    <div className="absolute inset-0 bg-[#F6F3EC] bg-[linear-gradient(rgba(0,0,0,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(0,0,0,0.05)_1px,transparent_1px)] bg-[size:6cqw_6cqw]">
      <p className="absolute -top-[3cqw] left-1/2 -translate-x-1/2 font-display text-[11cqw] font-extrabold tracking-tight text-black">market</p>
      <div className="absolute left-[30%] top-[26%] flex size-[11cqw] items-center justify-center border border-dashed border-black/70" style={anim("lk-select")}>
        <span className="font-display text-[7cqw] font-bold">r</span>
        {["-left-[0.6cqw] -top-[0.6cqw]", "-right-[0.6cqw] -top-[0.6cqw]", "-bottom-[0.6cqw] -left-[0.6cqw]", "-bottom-[0.6cqw] -right-[0.6cqw]"].map((p) => (
          <span key={p} className={`absolute size-[1.2cqw] border border-black bg-white ${p}`} />
        ))}
        <Cursor className="-bottom-[4cqw] -right-[3cqw]" />
      </div>
      <div className="absolute -bottom-[22cqw] left-1/2 size-[44cqw] -translate-x-1/2 rounded-full border-[5cqw] border-black" />
    </div>
  ),
  "search-story": (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-[3cqw] bg-[#202124]">
      <p className="font-display text-[8cqw] font-semibold tracking-tight text-white">
        find<span className="text-[#7BA7FF]">.</span>
      </p>
      <div className="flex w-[64%] items-center gap-[1.5cqw] rounded-full border border-white/20 bg-[#303134] px-[2.4cqw] py-[1.4cqw]">
        <svg viewBox="0 0 24 24" className="size-[2.4cqw] shrink-0" fill="none" stroke="#9aa0a6" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
        <span className="overflow-hidden whitespace-nowrap font-sans text-[2.2cqw] text-white/90" style={anim("type-reveal", 0, "steps(28,end) infinite")}>
          how to make motion graphics
        </span>
      </div>
      <div className="flex gap-[1.5cqw]">
        <span className="rounded bg-[#303134] px-[1.6cqw] py-[0.8cqw] text-[1.5cqw] text-white/70">Search</span>
        <span className="rounded bg-[#303134] px-[1.6cqw] py-[0.8cqw] text-[1.5cqw] text-white/70">Feeling lucky</span>
      </div>
    </div>
  ),
  "prompt-card": (
    <div className="absolute inset-0 flex items-center justify-center bg-white">
      <div className="absolute left-1/2 top-[62%] h-[22%] w-[58%] -translate-x-1/2 rounded-full bg-[#2563EB]/25 blur-[4cqw]" style={{ animation: "lk-glow 3s ease-in-out infinite" }} />
      <div className="relative w-[66%] rounded-[2cqw] bg-[#111] p-[2.4cqw] text-left shadow-[0_2cqw_5cqw_rgba(0,0,0,0.25)]">
        <p className="overflow-hidden whitespace-nowrap text-[2.4cqw] text-white" style={anim("type-reveal", 0, "steps(40,end) infinite")}>
          A bright loft in Lisbon under $1,800 with a terrace
        </p>
        <div className="mt-[2.4cqw] flex items-center justify-between">
          <span className="text-[1.4cqw] text-white/40">Made with era</span>
          <span className="flex size-[3.6cqw] items-center justify-center rounded-full bg-[#2563EB] text-[2cqw] text-white" style={{ animation: "lk-pulse 1.6s ease-out infinite" }}>↑</span>
        </div>
      </div>
    </div>
  ),
  "physics-lab": (
    <div className="absolute inset-0 bg-[#0B1F33] bg-[linear-gradient(rgba(125,211,252,0.08)_1px,transparent_1px),linear-gradient(90deg,rgba(125,211,252,0.08)_1px,transparent_1px)] bg-[size:5cqw_5cqw]">
      <svg viewBox="0 0 160 90" className="absolute inset-0 size-full" fill="none">
        <path d="M22 18 Q 60 78 136 74" stroke="#38bdf8" strokeOpacity=".35" strokeWidth="0.8" />
        <path d="M22 18 L 136 74" stroke="#fff" strokeWidth="1.4" pathLength={120} strokeDasharray="120" style={anim("mo-draw")} />
        {Array.from({ length: 12 }, (_, i) => {
          const x = 30 + i * 8.6;
          const y = 14 + i * 4.2;
          return <path key={i} d={`M${x} ${y} l2 -4`} stroke="#FACC15" strokeWidth=".8" />;
        })}
        <path d="M136 74 V58 l10 4 -10 4" fill="#FACC15" stroke="#FACC15" strokeWidth=".8" />
      </svg>
      <span className="absolute left-[85%] top-[82.2%] size-[3cqw] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_2cqw_#fff]" style={anim("lk-roll", 0, "cubic-bezier(.5,0,.9,.6) infinite")} />
    </div>
  ),
  "contact-sheet": (
    <div className="absolute inset-0 overflow-hidden bg-[#171B18]">
      {/* A 35mm strip of real frames drifts past; a grease-pencil circle selects one, which opens full-frame. */}
      <div className="absolute inset-x-0 top-[16%] h-[42%] bg-[#0d100e] py-[2.2cqw]">
        <div className="absolute inset-x-0 top-[0.6cqw] h-[1.2cqw] bg-[repeating-linear-gradient(90deg,transparent_0_1.6cqw,#2a2f2b_1.6cqw_3.4cqw)]" />
        <div className="absolute inset-x-0 bottom-[0.6cqw] h-[1.2cqw] bg-[repeating-linear-gradient(90deg,transparent_0_1.6cqw,#2a2f2b_1.6cqw_3.4cqw)]" />
        <div className="flex h-full w-max gap-[1.4cqw] pl-[4cqw]" style={anim("lk-strip", 0, "cubic-bezier(.65,0,.35,1) infinite")}>
          {[1, 2, 3, 4, 5, 6, 1, 2].map((n, i) => (
            <div key={i} className="relative aspect-video h-full shrink-0 overflow-hidden rounded-[0.4cqw] bg-[#222]">
              {/* eslint-disable-next-line @next/next/no-img-element -- tiny decorative frame stills */}
              <img src={`/media/frames/frame-${n}.webp`} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
              <span className="absolute bottom-[0.6cqw] left-[0.8cqw] font-mono text-[1.4cqw] text-[#DAC898]">{String(12 + i).padStart(2, "0")}A</span>
            </div>
          ))}
        </div>
      </div>
      <svg viewBox="0 0 160 90" className="absolute inset-0 size-full" fill="none" aria-hidden>
        <ellipse cx="80" cy="33" rx="25" ry="17" stroke="#DAC898" strokeWidth="1.1" strokeLinecap="round" pathLength={120} strokeDasharray="120" transform="rotate(-4 80 33)" style={anim("lk-circle")} />
      </svg>
      <div className="absolute inset-0 overflow-hidden" style={anim("lk-open", 0, "cubic-bezier(.7,0,.2,1) infinite")}>
        {/* eslint-disable-next-line @next/next/no-img-element -- decorative still */}
        <img src="/media/frames/frame-3.webp" alt="" loading="lazy" decoding="async" className="size-full object-cover" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_55%,rgba(0,0,0,.6))]" />
        <p className="absolute bottom-[8%] left-[6%] font-serif text-[6cqw] leading-none text-[#F5F2EA]">The select.</p>
      </div>
      <p className="absolute bottom-[10%] left-[6%] font-mono text-[1.8cqw] uppercase tracking-[0.2em] text-[#DAC898]/80">Roll 03 · circle take</p>
    </div>
  ),
  "ransom-collage": (
    <div className="absolute inset-0 bg-[#1E6F78]">
      <div className="absolute left-[6%] top-[8%] flex gap-[0.6cqw]">
        {"SIMPLE".split("").map((ch, i) => (
          <span key={i} className="px-[0.8cqw] font-serif text-[3.8cqw] font-bold leading-tight" style={{ background: ["#F5D547", "#fff", "#E5484D", "#fff", "#F5D547", "#fff"][i], color: i === 2 ? "#fff" : "#111", rotate: `${(i % 2 ? 4 : -5)}deg`, ...anim("mo-pop", i * 0.12) }}>
            {ch}
          </span>
        ))}
      </div>
      <div className="absolute left-[44%] top-[8%] flex gap-[0.6cqw]">
        {"CONCEPT".split("").map((ch, i) => (
          <span key={i} className="px-[0.7cqw] font-mono text-[3.2cqw] font-bold leading-tight" style={{ background: ["#fff", "#111", "#F5D547", "#fff", "#E5484D", "#fff", "#111"][i], color: [1, 6].includes(i) ? "#fff" : "#111", rotate: `${i % 2 ? -4 : 3}deg`, ...anim("mo-pop", 0.8 + i * 0.1) }}>
            {ch}
          </span>
        ))}
      </div>
      <span className="absolute left-[24%] top-[27%] z-10 h-[3cqw] w-[10cqw] rotate-[-8deg] bg-[#f3e9c6]/80" />
      <span className="absolute right-[14%] top-[27%] z-10 h-[3cqw] w-[10cqw] rotate-[6deg] bg-[#f3e9c6]/80" />
      <div className="absolute left-[8%] top-[30%] h-[58%] w-[42%] rounded-[1cqw] bg-[#243b55] p-[1.6cqw] shadow-lg">
        <div className="h-full rounded-[0.6cqw] bg-[repeating-linear-gradient(45deg,#cfd8c4_0_3px,#b6c4a8_3px_6px)] opacity-90" />
      </div>
      <div className="absolute right-[8%] top-[30%] flex h-[58%] w-[40%] items-center justify-center rounded-[1cqw] bg-[#d9d6cf]">
        <div className="h-[22%] w-[70%] border-2 border-dashed border-[#555]" />
      </div>
      <span className="absolute bottom-[4%] left-1/2 -translate-x-1/2 rounded-full bg-white px-[1.6cqw] text-[1.8cqw] font-bold">always the same</span>
      <Grain />
    </div>
  ),
  "red-editorial": (
    <div className="absolute inset-0 bg-white">
      <div className="absolute inset-0 bg-[#E10600]" style={anim("lk-slab", 0, "cubic-bezier(.7,0,.2,1) infinite")} />
      <p className="absolute left-[7%] top-[9%] max-w-[50%] font-serif text-[6.4cqw] italic leading-[0.95] text-black">The real price of cash.</p>
      <span className="absolute left-[7%] top-[36%] font-mono text-[1.6cqw] uppercase tracking-[0.2em] text-[#E10600]">Chapter 02</span>
      <div className="absolute bottom-[8%] left-[38%] flex flex-wrap-reverse gap-[0.4cqw] w-[28%]" style={anim("lk-drop", 0, "cubic-bezier(.3,0,.2,1) infinite")}>
        {Array.from({ length: 14 }, (_, i) => (
          <span key={i} className="size-[4.4cqw] rounded-full border-[0.4cqw] border-[#9a7b2f] bg-[radial-gradient(circle_at_35%_35%,#f4e1a1,#c9a24a)]" />
        ))}
      </div>
    </div>
  ),
  "route-map": (
    <div className="absolute inset-0 bg-[linear-gradient(160deg,#1f5f9e,#0f3360)]">
      <svg viewBox="0 0 160 90" className="absolute inset-0 size-full" fill="none">
        <path d="M0 8 C 18 6, 30 14, 44 22 S 62 44, 70 52 S 92 60, 100 66 S 120 74, 132 62 S 150 40, 160 44 V90 H0Z" fill="#3f7d3a" stroke="#cfe3b0" strokeWidth=".5" />
        <path d="M0 8 C 18 6, 30 14, 44 22 S 62 44, 70 52" fill="none" stroke="#2f6b2a" strokeWidth="6" strokeOpacity=".5" />
        <path d="M14 86 C 30 70, 48 74, 60 80" stroke="#2f6b2a" strokeWidth="9" strokeOpacity=".45" />
        <path d="M30 0 C 40 30, 60 40, 70 56 S 104 74, 116 62" stroke="#F97316" strokeWidth="1.8" strokeLinecap="round" pathLength={120} strokeDasharray="120" style={anim("mo-draw")} />
      </svg>
      <span className="absolute left-[72.5%] top-[69%] size-[3cqw] -translate-x-1/2 -translate-y-1/2 rounded-full border-[0.6cqw] border-white bg-[#F97316]" style={{ animation: "lk-pulse 1.6s ease-out infinite" }} />
      <span className="absolute right-[8%] top-[22%] rounded-[0.6cqw] border-[0.4cqw] border-white bg-[#F97316] px-[1.6cqw] py-[0.5cqw] font-display text-[3.6cqw] font-extrabold uppercase text-white" style={anim("mo-pop", 0.8)}>
        Your city
      </span>
      <Grain />
    </div>
  ),
};

const scenes = { ...baseScenes, ...proScenes } as Record<LookId, ReactNode>;
