"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, PencilLine, Play, Sparkles, Zap } from "lucide-react";

const CSS = `
.mp-root * { animation-duration: 4s; animation-iteration-count: infinite; animation-fill-mode: both; }
.mp-paused, .mp-paused * { animation-play-state: paused !important; }
.mp-still, .mp-still * { animation: none !important; }

/* shared */
@keyframes mp-zoom { 0% { transform: scale(1) } 100% { transform: scale(1.07) } }
.mp-zoom { animation-name: mp-zoom; animation-timing-function: linear; animation-direction: alternate; animation-duration: 8s !important; }

/* type 1 — clean */
@keyframes mp-lt { 0%, 12% { transform: translateX(-110%) } 24%, 82% { transform: translateX(0) } 94%, 100% { transform: translateX(-110%) } }
@keyframes mp-lt-bar { 0%, 10% { transform: scaleY(0) } 18%, 86% { transform: scaleY(1) } 96%, 100% { transform: scaleY(0) } }
@keyframes mp-callout { 0%, 42% { opacity: 0; transform: translateY(6px) } 52%, 84% { opacity: 1; transform: translateY(0) } 94%, 100% { opacity: 0 } }
@keyframes mp-line { 0%, 44% { transform: scaleX(0) } 56%, 84% { transform: scaleX(1) } 94%, 100% { transform: scaleX(0) } }
.mp-lt { animation-name: mp-lt; animation-timing-function: cubic-bezier(0.16,1,0.3,1); }
.mp-lt-bar { animation-name: mp-lt-bar; transform-origin: bottom; }
.mp-callout { animation-name: mp-callout; animation-timing-function: cubic-bezier(0.16,1,0.3,1); }
.mp-line { animation-name: mp-line; transform-origin: left; }

/* type 2 — dynamic */
@keyframes mp-punch { 0%, 22% { transform: scale(1) } 26%, 48% { transform: scale(1.16) } 52%, 74% { transform: scale(1.05) rotate(-1deg) } 78%, 100% { transform: scale(1) } }
@keyframes mp-slam { 0%, 24% { transform: scale(2.4) rotate(-8deg); opacity: 0 } 30% { transform: scale(0.92) rotate(-4deg); opacity: 1 } 34%, 70% { transform: scale(1) rotate(-4deg); opacity: 1 } 78%, 100% { transform: scale(0.6) rotate(-4deg); opacity: 0 } }
@keyframes mp-fly1 { 0% { transform: translate(-140%, 60%) rotate(0) } 30%, 100% { transform: translate(0,0) rotate(225deg) } }
@keyframes mp-fly2 { 0%, 10% { transform: translate(160%, -80%) scale(0) } 40%, 100% { transform: translate(0,0) scale(1) } }
@keyframes mp-ring { to { transform: rotate(360deg) } }
@keyframes mp-arrow { 0%, 100% { transform: translate(0,0) } 50% { transform: translate(14%, -14%) } }
@keyframes mp-bar { 0%, 40% { transform: scaleX(0) } 55%, 100% { transform: scaleX(1) } }
.mp-punch { animation-name: mp-punch; animation-timing-function: cubic-bezier(0.34,1.56,0.64,1); }
.mp-slam { animation-name: mp-slam; animation-timing-function: cubic-bezier(0.16,1,0.3,1); }
.mp-fly1 { animation-name: mp-fly1; animation-timing-function: cubic-bezier(0.16,1,0.3,1); }
.mp-fly2 { animation-name: mp-fly2; animation-timing-function: cubic-bezier(0.34,1.56,0.64,1); }
.mp-ring { animation-name: mp-ring; animation-timing-function: linear; }
.mp-arrow { animation-name: mp-arrow; animation-duration: 1s !important; animation-timing-function: ease-in-out; }
.mp-bar { animation-name: mp-bar; transform-origin: left; animation-timing-function: cubic-bezier(0.16,1,0.3,1); }

/* type 3 — cinematic */
@keyframes mp-px-back { from { transform: translateX(0) scale(1.15) } to { transform: translateX(-4%) scale(1.15) } }
@keyframes mp-px-mid { from { transform: translateX(0) } to { transform: translateX(-10%) } }
@keyframes mp-px-front { from { transform: translateX(6%) } to { transform: translateX(-18%) } }
@keyframes mp-spin3d { from { transform: rotateY(0) rotateX(14deg) } to { transform: rotateY(360deg) rotateX(14deg) } }
@keyframes mp-leak { 0%, 20% { transform: translateX(-120%) skewX(-20deg); opacity: 0 } 40% { opacity: 0.9 } 60%, 100% { transform: translateX(220%) skewX(-20deg); opacity: 0 } }
@keyframes mp-wipe { 0%, 78% { transform: translateX(-105%) } 88% { transform: translateX(0) } 100% { transform: translateX(105%) } }
@keyframes mp-title { 0%, 18% { letter-spacing: 0.6em; opacity: 0 } 36%, 76% { letter-spacing: 0.18em; opacity: 1 } 84%, 100% { opacity: 0 } }
.mp-px-back { animation-name: mp-px-back; animation-timing-function: linear; animation-direction: alternate; }
.mp-px-mid { animation-name: mp-px-mid; animation-timing-function: linear; animation-direction: alternate; }
.mp-px-front { animation-name: mp-px-front; animation-timing-function: linear; animation-direction: alternate; }
.mp-spin3d { animation-name: mp-spin3d; animation-timing-function: linear; transform-style: preserve-3d; }
.mp-leak { opacity: 0; animation-name: mp-leak; animation-timing-function: ease-in-out; }
.mp-wipe { transform: translateX(-105%); animation-name: mp-wipe; animation-timing-function: cubic-bezier(0.7,0,0.3,1); }
.mp-title { animation-name: mp-title; animation-timing-function: cubic-bezier(0.16,1,0.3,1); }
`;

function useLiveState(playing: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "80px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const cls = reduced || !playing ? "mp-still" : visible ? "" : "mp-paused";
  return { ref, cls };
}

function Footage({ children, tint = "#3a0d1a" }: { children?: ReactNode; tint?: string }) {
  return (
    <div className="mp-zoom absolute inset-0" style={{ background: `radial-gradient(90% 120% at 30% 30%, ${tint}, #0b0b0d 70%)` }}>
      <span className="absolute left-[38%] top-[22%] h-[38%] aspect-square rounded-full bg-black/80" />
      <span className="absolute bottom-0 left-[22%] h-[38%] w-[46%] rounded-t-[50%] bg-black/85" />
      <span className="absolute right-[14%] top-[18%] h-[22%] aspect-square rounded-full bg-[rgba(255,130,150,0.18)] blur-[10px]" />
      {children}
    </div>
  );
}

function TypeClean() {
  return (
    <>
      <Footage tint="#2a2a31" />
      <div className="absolute bottom-[12%] left-[6%] flex items-stretch gap-[1.5%] overflow-hidden" style={{ width: "54%" }}>
        <span className="mp-lt-bar w-[3px] shrink-0 bg-[#E31737]" />
        <div className="mp-lt rounded-[6px] bg-white/95 px-[5%] py-[3%]">
          <p className="text-[clamp(8px,2.6cqw,15px)] font-semibold leading-tight text-[#0B0B0D]">Your name</p>
          <p className="text-[clamp(6px,1.8cqw,11px)] text-[#0B0B0D]/60">Title · Channel</p>
        </div>
      </div>
      <div className="mp-callout absolute right-[7%] top-[14%] flex items-center gap-[6px]">
        <span className="mp-line h-px w-[4cqw] bg-white/80" />
        <span className="rounded-full border border-white/40 bg-black/40 px-[1.6cqw] py-[0.6cqw] text-[clamp(6px,1.8cqw,11px)] font-medium text-white backdrop-blur-sm">Key point</span>
      </div>
    </>
  );
}

function TypeDynamic() {
  return (
    <>
      <div className="mp-punch absolute inset-0">
        <Footage tint="#5a0f1f" />
      </div>
      <span className="mp-ring absolute right-[8%] top-[10%] h-[26%] aspect-square rounded-full border-[3px] border-dashed border-white/70" />
      <span className="mp-fly1 absolute left-[8%] top-[14%] h-[10%] aspect-square rounded-[4px] bg-[#E31737]" />
      <span className="mp-fly2 absolute bottom-[18%] right-[22%] h-[12%] aspect-square rounded-full bg-white" />
      <div className="mp-slam absolute left-[12%] top-[38%] origin-center">
        <span className="block bg-[#E31737] px-[2.4cqw] py-[1cqw] text-[clamp(10px,5.4cqw,30px)] font-black uppercase leading-none tracking-[-0.03em] text-white shadow-[0.8cqw_0.8cqw_0_#0B0B0D]">Watch this</span>
      </div>
      <span className="mp-arrow absolute bottom-[14%] left-[46%] flex h-[16%] aspect-square items-center justify-center rounded-full bg-white text-[#0B0B0D]">
        <ArrowUpRight className="h-[60%] w-[60%]" strokeWidth={2.6} />
      </span>
      <span className="absolute bottom-[10%] left-[8%] flex items-center gap-[1cqw] text-white">
        <Zap className="h-[3.6cqw] w-[3.6cqw] fill-[#ffd60a] text-[#ffd60a]" />
        <span className="mp-bar block h-[1.2cqw] w-[20cqw] rounded-full bg-white/90" />
      </span>
    </>
  );
}

function TypeCinematic() {
  return (
    <>
      <div className="mp-px-back absolute inset-0" style={{ background: "linear-gradient(180deg,#1a0a10 0%,#690E22 55%,#0B0B0D 100%)" }}>
        <span className="absolute left-[56%] top-[30%] h-[30%] aspect-square rounded-full bg-[radial-gradient(circle,#ffb3bf,#E31737_45%,transparent_70%)] opacity-80" />
      </div>
      <div className="mp-px-mid absolute inset-x-[-10%] bottom-0 h-[45%]" style={{ background: "#2b0710", clipPath: "polygon(0 60%,15% 30%,30% 55%,48% 20%,66% 50%,82% 25%,100% 45%,100% 100%,0 100%)" }} />
      <div className="mp-px-front absolute inset-x-[-20%] bottom-0 h-[28%]" style={{ background: "#0B0B0D", clipPath: "polygon(0 50%,20% 20%,40% 55%,62% 15%,80% 45%,100% 30%,100% 100%,0 100%)" }} />
      <div className="absolute left-[14%] top-[22%] h-[32%] aspect-square" style={{ perspective: "300px" }}>
        <div className="mp-spin3d relative h-full w-full">
          <span className="absolute inset-0 rounded-[14%] border border-white/40 bg-[linear-gradient(135deg,rgba(255,255,255,0.55),rgba(227,23,55,0.4))] shadow-[0_0_30px_rgba(227,23,55,0.5)]" style={{ transform: "translateZ(14px)" }} />
          <span className="absolute inset-0 rounded-[14%] bg-[#690E22]/80" style={{ transform: "translateZ(-14px)" }} />
        </div>
      </div>
      <p className="mp-title absolute inset-x-0 top-[44%] text-center text-[clamp(8px,3.4cqw,20px)] font-semibold uppercase text-white">Chapter one</p>
      <span className="mp-leak absolute inset-y-[-20%] left-0 w-[35%] bg-[linear-gradient(90deg,transparent,rgba(255,170,120,0.65),rgba(255,80,110,0.5),transparent)] mix-blend-screen blur-[6px]" />
      <span className="mp-wipe absolute inset-0 bg-[#E31737]" />
      <span aria-hidden className="absolute inset-x-0 top-0 h-[9%] bg-black" />
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-[9%] bg-black" />
    </>
  );
}

const LABEL: Record<string, string> = { "type-1": "Type 1 — Clean", "type-2": "Type 2 — Dynamic", "type-3": "Type 3 — Cinematic" };

export function MotionPreview({ typeId, playing = true }: { typeId: string; playing?: boolean }) {
  const { ref, cls } = useLiveState(playing);

  if (typeId === "custom") {
    return (
      <div ref={ref} className="relative flex aspect-video w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-[18px] border-2 border-dashed border-ink/25 bg-paper text-center [container-type:inline-size]">
        <span className="relative flex h-[18cqw] max-h-14 w-[18cqw] max-w-14 items-center justify-center rounded-full bg-white text-ink shadow-sm">
          <PencilLine className="h-1/2 w-1/2" />
          <Sparkles className="absolute -right-1 -top-1 h-1/3 w-1/3 text-crimson" />
        </span>
        <p className="text-[clamp(11px,3.6cqw,16px)] font-semibold text-ink">Something else</p>
        <p className="text-[clamp(10px,2.8cqw,13px)] text-stone">None of these? Tell us after.</p>
      </div>
    );
  }

  return (
    <div ref={ref} className={`mp-root relative aspect-video w-full overflow-hidden rounded-[18px] bg-[#0B0B0D] [container-type:inline-size] ${cls}`}>
      <style>{CSS}</style>
      {typeId === "type-1" ? <TypeClean /> : typeId === "type-2" ? <TypeDynamic /> : <TypeCinematic />}
      <span className="absolute left-[3%] top-[5%] z-10 flex items-center gap-1 rounded-full bg-black/45 px-2 py-0.5 text-[clamp(7px,1.7cqw,10px)] font-medium text-white/85 backdrop-blur-sm">
        <Play className="h-2.5 w-2.5 fill-current" /> Example
      </span>
      <span className="sr-only">Animated example of motion graphics {LABEL[typeId] ?? typeId}</span>
    </div>
  );
}
