import type { CSSProperties, ReactNode } from "react";
import type { LookId } from "@/content/looks";

const run = (name: string, dur = "4.8s", rest = "var(--ease-out-expo) infinite", delay = 0): CSSProperties => ({
  animation: `${name} ${dur} ${rest}`,
  animationDelay: `${delay}s`,
});

const Grain = () => <div className="grain pointer-events-none absolute inset-0" />;

/** Second set of looks: Swiss, Bauhaus, chrome, aurora, split-flap, neon, luxury, marquee, isometric, riso, cinematic, VHS. */
export const proScenes: Partial<Record<LookId, ReactNode>> = {
  "swiss-grid": (
    <div className="absolute inset-0 bg-[#F4F2EE] text-[#111]">
      <div className="absolute inset-0 grid grid-cols-6">
        {Array.from({ length: 6 }, (_, i) => <span key={i} className="border-r border-black/10" />)}
      </div>
      <div className="absolute left-[4%] top-[8%] font-sans text-[1.6cqw] font-semibold uppercase tracking-[0.15em]">Annual report — 2026</div>
      <div className="absolute right-[4%] top-[8%] font-mono text-[1.6cqw]">03 / 12</div>
      <div className="absolute left-[4%] top-[24%] h-[1em] overflow-hidden font-sans text-[22cqw] font-bold leading-none tracking-[-0.06em]">
        <div style={run("lk-swiss", "6s", "cubic-bezier(.8,0,.2,1) infinite")}>
          {["+48%", "2.4M", "×12", "+48%"].map((n, i) => <p key={i} className="h-[1em]">{n}</p>)}
        </div>
      </div>
      <div className="absolute bottom-[10%] left-[50%] h-[22%] w-[33.4%] bg-[#E30613]" style={run("lk-block", "6s", "cubic-bezier(.8,0,.2,1) infinite")} />
      <p className="absolute bottom-[10%] left-[4%] max-w-[40%] font-sans text-[1.8cqw] leading-snug">Growth measured across every market, quarter on quarter.</p>
    </div>
  ),
  bauhaus: (
    <div className="absolute inset-0 bg-[#F2EBDD]">
      <span className="absolute left-[12%] top-[18%] size-[26cqw] rounded-full bg-[#1D4ED8]" style={run("lk-bau-a", "6s", "cubic-bezier(.7,0,.3,1) infinite")} />
      <span className="absolute right-[14%] top-[14%] size-[20cqw] bg-[#D62828]" style={run("lk-bau-b", "6s", "cubic-bezier(.7,0,.3,1) infinite")} />
      <span className="absolute bottom-[-12%] left-[42%] size-[30cqw] rounded-t-full bg-[#F5B700]" style={{ ...run("lk-bau-c", "6s", "cubic-bezier(.7,0,.3,1) infinite"), transformOrigin: "50% 100%" }} />
      <span className="absolute bottom-[12%] left-[6%] h-[3cqw] w-[30%] bg-[#111]" />
      <p className="absolute bottom-[18%] left-[6%] font-display text-[6cqw] font-extrabold uppercase leading-none tracking-tight text-[#111]">Form<br />follows</p>
    </div>
  ),
  "liquid-chrome": (
    <div className="absolute inset-0 overflow-hidden bg-[#070707]">
      <div className="absolute left-[30%] top-[14%] size-[40cqw]" style={{ ...run("lk-morph", "9s", "ease-in-out infinite"), borderRadius: "42% 58% 63% 37% / 41% 44% 56% 59%", background: "conic-gradient(from 210deg, #f5f7fa, #8a929e, #1b1d22, #c9ced6, #ffffff, #5d636d, #e9edf2, #f5f7fa)", boxShadow: "inset -2cqw -2cqw 5cqw rgba(0,0,0,.65), inset 1cqw 1cqw 3cqw rgba(255,255,255,.6), 0 0 8cqw rgba(201,206,214,.15)" }} />
      <p className="absolute inset-x-0 bottom-[12%] text-center font-serif text-[4.6cqw] italic text-white/90">Made to be noticed</p>
      <Grain />
    </div>
  ),
  aurora: (
    <div className="absolute inset-0 overflow-hidden bg-[#05060d]">
      <span className="absolute -left-[10%] -top-[30%] size-[70cqw] rounded-full bg-[#7C3AED] opacity-70 blur-[8cqw]" style={run("lk-aurora", "10s", "ease-in-out infinite")} />
      <span className="absolute -right-[15%] top-[10%] size-[60cqw] rounded-full bg-[#06B6D4] opacity-60 blur-[8cqw]" style={run("lk-aurora", "12s", "ease-in-out infinite", -4)} />
      <span className="absolute -bottom-[40%] left-[25%] size-[55cqw] rounded-full bg-[#F472B6] opacity-50 blur-[8cqw]" style={run("lk-aurora", "14s", "ease-in-out infinite", -7)} />
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center text-white">
        <span className="rounded-full border border-white/25 bg-white/10 px-[1.6cqw] py-[0.6cqw] text-[1.5cqw]">New · Version 2</span>
        <p className="mt-[2cqw] font-display text-[7cqw] font-semibold leading-[0.95] tracking-[-0.04em]">Money, <br />made calm.</p>
      </div>
    </div>
  ),
  "split-flap": (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-[2cqw] bg-[#121212] [perspective:40cqw]">
      <p className="font-mono text-[1.6cqw] uppercase tracking-[0.3em] text-[#F5B700]/70">Departures</p>
      <div className="flex gap-[0.8cqw]">
        {"LAUNCH".split("").map((ch, i) => (
          <span key={i} className="relative flex h-[12cqw] w-[8.4cqw] items-center justify-center overflow-hidden rounded-[0.8cqw] bg-[#1f1f1f] font-mono text-[8cqw] font-bold text-[#F5B700] shadow-[inset_0_-0.4cqw_0_rgba(0,0,0,0.5)]" style={run("lk-flap", "4s", "ease-in infinite", i * 0.12)}>
            {ch}
            <span className="absolute inset-x-0 top-1/2 h-[0.25cqw] bg-black/70" />
          </span>
        ))}
      </div>
      <p className="font-mono text-[1.8cqw] text-white/60">Gate 03 · 09:41 · On time</p>
    </div>
  ),
  "neon-noir": (
    <div className="absolute inset-0 overflow-hidden bg-[#06040d]">
      <div className="absolute inset-x-[-20%] bottom-[-30%] h-[80%] [transform:perspective(30cqw)_rotateX(60deg)] bg-[linear-gradient(rgba(255,46,136,.55)_1px,transparent_1px),linear-gradient(90deg,rgba(0,229,255,.45)_1px,transparent_1px)] bg-[size:6cqw_6cqw]" />
      <div className="absolute left-1/2 top-[6%] size-[20cqw] -translate-x-1/2 rounded-full bg-[linear-gradient(#ff2e88,#ff9a3c)] shadow-[0_0_6cqw_#ff2e88]" style={{ maskImage: "repeating-linear-gradient(#000 0 7%, transparent 7% 10%)" }} />
      <p className="absolute inset-x-0 top-[50%] text-center font-display text-[9cqw] font-extrabold uppercase tracking-tight text-transparent [-webkit-text-stroke:0.25cqw_#00E5FF] [filter:drop-shadow(0_0_1.2cqw_#00E5FF)]" style={run("lk-flicker", "3.6s", "steps(1) infinite")}>
        After dark
      </p>
      <div className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(rgba(255,255,255,0.04)_0_1px,transparent_1px_3px)]" style={run("lk-scan", "0.4s", "linear infinite")} />
    </div>
  ),
  "luxe-serif": (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0c0b09] text-[#F5F0E6]">
      <span className="h-px w-[18%] bg-[#D4AF37]" />
      <p className="mt-[2.4cqw] font-serif text-[8.5cqw] leading-none tracking-[-0.01em]" style={run("lk-mask", "6s", "cubic-bezier(.65,0,.35,1) infinite")}>
        Maison <span className="italic text-[#D4AF37]">Noir</span>
      </p>
      <p className="mt-[2cqw] font-sans text-[1.5cqw] uppercase tracking-[0.5em] text-[#F5F0E6]/60">Paris · Est. 1998</p>
      <span className="mt-[2.4cqw] h-px w-[18%] bg-[#D4AF37]" />
      <Grain />
    </div>
  ),
  marquee: (
    <div className="absolute inset-0 flex flex-col justify-center gap-[1cqw] overflow-hidden bg-[#0B0B0B] font-display font-extrabold uppercase leading-[0.9] tracking-[-0.04em]">
      {[
        { text: "Move fast · Move fast · ", cls: "text-[#E8FF3A]", anim: "lk-marquee-l" },
        { text: "Make noise · Make noise · ", cls: "text-transparent [-webkit-text-stroke:0.2cqw_#fff]", anim: "lk-marquee-r" },
        { text: "Move fast · Move fast · ", cls: "text-white", anim: "lk-marquee-l" },
      ].map((row, i) => (
        <div key={i} className="flex w-max whitespace-nowrap text-[11cqw]" style={run(row.anim, `${7 + i * 2}s`, "linear infinite")}>
          <span className={row.cls}>{row.text.repeat(2)}</span>
          <span className={row.cls}>{row.text.repeat(2)}</span>
        </div>
      ))}
    </div>
  ),
  isometric: (
    <div className="absolute inset-0 bg-[linear-gradient(160deg,#F8FAFC,#E2E8F0)]">
      <div className="absolute left-1/2 top-[58%] -translate-x-1/2 -translate-y-1/2 [transform-style:preserve-3d] [transform:rotateX(55deg)_rotateZ(45deg)]">
        <div className="relative size-[30cqw] rounded-[1cqw] bg-white shadow-[1.5cqw_1.5cqw_0_#CBD5E1]" />
        {[
          { x: "8%", y: "8%", s: "9cqw", h: "6cqw", c: "#6366F1", d: 0 },
          { x: "58%", y: "10%", s: "8cqw", h: "11cqw", c: "#818CF8", d: 0.25 },
          { x: "30%", y: "56%", s: "10cqw", h: "4cqw", c: "#A5B4FC", d: 0.5 },
        ].map((b, i) => (
          <span key={i} className="absolute" style={{ left: b.x, top: b.y, width: b.s, height: b.s, ...run("lk-stack", "5s", "cubic-bezier(.3,1.4,.6,1) infinite", b.d) }}>
            <span className="absolute inset-0 rounded-[0.5cqw]" style={{ background: b.c, transform: `translateZ(${b.h})`, boxShadow: `${b.h} ${b.h} 0 color-mix(in oklab, ${b.c} 60%, #1e1b4b)` }} />
          </span>
        ))}
      </div>
      <p className="absolute left-[5%] top-[8%] font-display text-[3.6cqw] font-semibold tracking-tight text-[#1E1B4B]">How it ships</p>
    </div>
  ),
  "riso-halftone": (
    <div className="absolute inset-0 overflow-hidden bg-[#F7F1E3]">
      <div className="absolute -right-[8%] top-[10%] size-[44cqw] rounded-full" style={{ background: "radial-gradient(circle, #0078BF 32%, transparent 34%) 0 0 / 1.6cqw 1.6cqw", mixBlendMode: "multiply" }} />
      <div className="absolute right-[6%] top-[18%] size-[36cqw] rounded-full" style={{ background: "radial-gradient(circle, #FF48B0 30%, transparent 32%) 0 0 / 1.2cqw 1.2cqw", mixBlendMode: "multiply", ...run("lk-misreg", "2.4s", "steps(2) infinite") }} />
      <p className="absolute left-[6%] top-[16%] font-display text-[11cqw] font-extrabold uppercase leading-[0.85] tracking-[-0.04em] text-[#FF48B0] mix-blend-multiply">Print<br />club</p>
      <p className="absolute left-[6.6%] top-[17%] font-display text-[11cqw] font-extrabold uppercase leading-[0.85] tracking-[-0.04em] text-[#0078BF] opacity-80 mix-blend-multiply" style={run("lk-misreg", "2.4s", "steps(2) infinite")}>Print<br />club</p>
      <p className="absolute bottom-[8%] left-[6%] font-mono text-[1.6cqw] uppercase tracking-widest text-[#0078BF]">Issue 07 · two inks</p>
      <Grain />
    </div>
  ),
  "cinematic-title": (
    <div className="absolute inset-0 overflow-hidden bg-[#0d0b08]">
      <div className="absolute inset-0 bg-[radial-gradient(60%_80%_at_70%_40%,#3a2a14,transparent_70%)]" />
      <div className="absolute inset-y-0 left-[-20%] w-[60%] bg-[linear-gradient(90deg,transparent,rgba(255,170,80,.55),transparent)] blur-[3cqw]" style={run("lk-leak", "7s", "ease-in-out infinite")} />
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <p className="font-serif text-[6cqw] uppercase text-[#E9C46A]" style={run("lk-fadeup", "6s", "ease-out infinite")}>Northbound</p>
        <p className="mt-[1.6cqw] font-sans text-[1.4cqw] uppercase tracking-[0.6em] text-white/50">A film by Era</p>
      </div>
      <div className="absolute inset-x-0 top-0 h-[12%] bg-black" />
      <div className="absolute inset-x-0 bottom-0 h-[12%] bg-black" />
      <Grain />
    </div>
  ),
  "retro-vhs": (
    <div className="absolute inset-0 overflow-hidden bg-[#141019]">
      <div className="absolute inset-0 bg-[radial-gradient(80%_70%_at_50%_45%,#2b2240,#0b0910)]" />
      <p className="absolute left-[5%] top-[7%] font-mono text-[2.6cqw] font-bold text-white [text-shadow:0_0_0.6cqw_#fff]">▶ PLAY</p>
      <p className="absolute right-[5%] top-[7%] font-mono text-[2.2cqw] text-white/85">SP 0:03:12</p>
      <p className="absolute inset-x-0 top-[38%] text-center font-display text-[10cqw] font-extrabold uppercase italic tracking-tight text-white" style={run("lk-rgb", "3s", "steps(1) infinite")}>
        Summer &apos;98
      </p>
      <p className="absolute bottom-[8%] left-[5%] font-mono text-[2cqw] text-white/80">JUL. 14 1998 · 18:42</p>
      <div className="absolute inset-x-0 h-[6%] bg-white/10 blur-[0.4cqw]" style={run("lk-track", "3.2s", "linear infinite")} />
      <div className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(rgba(0,0,0,0.25)_0_1px,transparent_1px_3px)]" />
      <Grain />
    </div>
  ),
};
