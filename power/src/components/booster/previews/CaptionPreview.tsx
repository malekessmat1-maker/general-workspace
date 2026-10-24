"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { PencilLine, Sparkles } from "lucide-react";
import { CAPTION_STYLES } from "@/lib/styleOptions";

const WORDS = ["this", "is", "how", "your", "captions", "will", "look"];
const LINE = WORDS.join(" ");
const KEY = new Set(["captions", "look"]);
const EMOJI: Record<string, string> = { how: "🤔", captions: "💬", look: "👀" };
const CHUNK = 3;
const PAUSE_STEPS = 3;
/** Representative frame for paused / reduced-motion previews. */
const STATIC_IDX = 4;

const BACKGROUNDS = [
  ["#1a0a10", "#3a0d1a", "#0b0b0d"],
  ["#0d1117", "#1d2433", "#08090c"],
  ["#14100c", "#33241a", "#0a0806"],
  ["#0e0e14", "#2a1630", "#09080b"],
  ["#0b1210", "#18302a", "#070a09"],
  ["#120d0d", "#401515", "#090707"],
];

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** One cheap interval per preview; stops when off-screen, paused or reduced-motion. */
function useStepClock(steps: number, ms: number, playing: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    setReduced(reducedMotion());
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "80px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const running = playing && visible && !reduced;
  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => setStep((s) => (s + 1) % steps), ms);
    return () => window.clearInterval(t);
  }, [running, steps, ms]);

  return { ref, step, still: !playing || reduced };
}

const shade = "0 2px 0 rgba(0,0,0,0.55), 0 4px 18px rgba(0,0,0,0.45)";

function Word({ children, style, className = "" }: { children: ReactNode; style?: CSSProperties; className?: string }) {
  return (
    <span className={`inline-block ${className}`} style={style}>
      {children}
    </span>
  );
}

function renderStyle(id: string, idx: number, chars: number): { node: ReactNode; pos: "center" | "low" | "bottom" } {
  const shown = WORDS.slice(0, idx + 1);
  const chunkStart = Math.floor(Math.max(idx, 0) / CHUNK) * CHUNK;
  const chunk = WORDS.slice(chunkStart, idx + 1).map((w, i) => ({ w, i: chunkStart + i }));
  const flex = "flex flex-wrap justify-center gap-x-[2.2cqw] gap-y-[1cqw] px-[6cqw] text-center";

  switch (id) {
    case "bold-pop":
      return {
        pos: "center",
        node: (
          <div className={flex}>
            {chunk.map(({ w, i }) => (
              <Word key={i} className={`text-[11cqw] font-black uppercase leading-none tracking-[-0.02em] text-white ${i === idx ? "cp-pop" : ""}`} style={{ textShadow: shade, WebkitTextStroke: "0.4cqw #000", paintOrder: "stroke fill" }}>
                {w}
              </Word>
            ))}
          </div>
        ),
      };
    case "karaoke":
      return {
        pos: "low",
        node: (
          <div className={flex}>
            {WORDS.map((w, i) => (
              <Word
                key={i}
                className="rounded-[1.4cqw] px-[1cqw] text-[8.5cqw] font-extrabold leading-tight transition-colors duration-150"
                style={{
                  color: i < idx ? "#fff" : i === idx ? "#0b0b0d" : "rgba(255,255,255,0.45)",
                  background: i === idx ? "#ffd60a" : "transparent",
                  textShadow: i === idx ? "none" : shade,
                }}
              >
                {w}
              </Word>
            ))}
          </div>
        ),
      };
    case "minimal": {
      const group = WORDS.slice(idx < 4 ? 0 : 4, idx + 1);
      return {
        pos: "bottom",
        node: <p className="px-[8cqw] text-center text-[5.6cqw] font-normal lowercase tracking-[0.01em] text-white/90" style={{ textShadow: "0 1px 6px rgba(0,0,0,0.6)" }}>{group.join(" ")}</p>,
      };
    }
    case "boxed":
      return {
        pos: "center",
        node: (
          <div className={flex}>
            {chunk.map(({ w, i }) => (
              <Word key={i} className={`rounded-[1.8cqw] px-[2cqw] py-[0.6cqw] text-[8.5cqw] font-extrabold leading-tight ${i === idx ? "cp-pop" : ""}`} style={{ background: i === idx ? "#E31737" : "#fff", color: i === idx ? "#fff" : "#0b0b0d" }}>
                {w}
              </Word>
            ))}
          </div>
        ),
      };
    case "outline":
      return {
        pos: "center",
        node: (
          <div className={flex}>
            {WORDS.map((w, i) => (
              <Word key={i} className="text-[9.5cqw] font-black uppercase leading-none" style={{ color: i === idx ? "#fff" : "transparent", WebkitTextStroke: "0.35cqw #fff", textShadow: i === idx ? "0 0 4cqw rgba(255,255,255,0.35)" : "none" }}>
                {w}
              </Word>
            ))}
          </div>
        ),
      };
    case "gradient":
      return {
        pos: "center",
        node: (
          <div className={flex}>
            {chunk.map(({ w, i }) => (
              <Word
                key={i}
                className="cp-grad text-[12cqw] font-black leading-none tracking-[-0.03em]"
                style={{ backgroundImage: "linear-gradient(90deg,#ff4d63,#ffd1d8,#E31737,#ff9a3d,#ff4d63)", backgroundSize: "300% 100%", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent", filter: "drop-shadow(0 2px 6px rgba(0,0,0,0.5))" }}
              >
                {w}
              </Word>
            ))}
          </div>
        ),
      };
    case "typewriter":
      return {
        pos: "low",
        node: (
          <p className="px-[7cqw] text-center font-mono text-[6.6cqw] font-medium leading-snug text-white" style={{ textShadow: shade }}>
            <span className="rounded bg-black/55 px-[1.5cqw] py-[0.5cqw]">
              {LINE.slice(0, chars)}
              <span className="cp-caret ml-[0.3cqw] inline-block h-[6cqw] w-[0.9cqw] translate-y-[0.8cqw] bg-[#E31737]" />
            </span>
          </p>
        ),
      };
    case "bounce":
      return {
        pos: "center",
        node: (
          <div className={flex}>
            {chunk.map(({ w, i }) => (
              <Word key={i} className={`text-[10.5cqw] font-black leading-none text-[#ffe14d] ${i === idx ? "cp-bounce" : ""}`} style={{ textShadow: "0 0.8cqw 0 #0b0b0d, 0 2cqw 4cqw rgba(0,0,0,0.5)" }}>
                {w}
              </Word>
            ))}
          </div>
        ),
      };
    case "neon":
      return {
        pos: "center",
        node: (
          <div className={`${flex} cp-flicker`}>
            {chunk.map(({ w, i }) => (
              <Word key={i} className="text-[10cqw] font-bold leading-none text-[#ffe6ea]" style={{ textShadow: "0 0 1cqw #fff, 0 0 3cqw #ff3d5f, 0 0 6cqw #E31737, 0 0 10cqw #E31737" }}>
                {w}
              </Word>
            ))}
          </div>
        ),
      };
    case "editorial":
      return {
        pos: "low",
        node: (
          <p className="px-[8cqw] text-center text-[8cqw] italic leading-[1.15] text-white" style={{ fontFamily: 'Georgia, "Times New Roman", serif', textShadow: "0 2px 10px rgba(0,0,0,0.6)" }}>
            {WORDS.map((w, i) => (
              <span key={i} className="transition-opacity duration-300" style={{ opacity: i <= idx ? 1 : 0 }}>
                {i === 0 ? "This" : w}{" "}
              </span>
            ))}
          </p>
        ),
      };
    case "emoji":
      return {
        pos: "center",
        node: (
          <div className={flex}>
            {chunk.map(({ w, i }) => (
              <Word key={i} className={`text-[10cqw] font-black uppercase leading-none text-white ${i === idx ? "cp-pop" : ""}`} style={{ textShadow: shade }}>
                {w}
                {EMOJI[w] && <span className="ml-[1cqw] inline-block not-italic">{EMOJI[w]}</span>}
              </Word>
            ))}
          </div>
        ),
      };
    case "punch":
      return {
        pos: "center",
        node: (
          <Word key={idx} className="cp-punch text-[19cqw] font-black uppercase leading-none tracking-[-0.04em] text-white" style={{ textShadow: shade }}>
            {WORDS[Math.max(idx, 0)]}
          </Word>
        ),
      };
    case "subtitle": {
      const l1 = WORDS.slice(0, 4).filter((_, i) => i <= idx);
      const l2 = WORDS.slice(4).filter((_, i) => i + 4 <= idx);
      return {
        pos: "bottom",
        node: (
          <div className="flex flex-col items-center gap-[0.8cqw] px-[6cqw] text-center text-[6cqw] font-medium leading-tight text-white">
            <span className="bg-black/70 px-[1.6cqw] py-[0.3cqw]">{l1.join(" ") || " "}</span>
            <span className="bg-black/70 px-[1.6cqw] py-[0.3cqw]" style={{ visibility: l2.length ? "visible" : "hidden" }}>{l2.join(" ") || " "}</span>
          </div>
        ),
      };
    }
    case "highlighter":
      return {
        pos: "center",
        node: (
          <div className={flex}>
            {shown.map((w, i) => (
              <span key={i} className="relative inline-block text-[9cqw] font-extrabold leading-tight text-white" style={{ textShadow: KEY.has(w) ? "none" : shade }}>
                {KEY.has(w) && <span className="cp-marker absolute inset-x-[-1cqw] bottom-[0.6cqw] top-[2.4cqw] -z-0 -rotate-1 rounded-[1cqw] bg-[#E31737]" />}
                <span className="relative">{w}</span>
              </span>
            ))}
          </div>
        ),
      };
    case "glitch":
      return {
        pos: "center",
        node: (
          <div className={flex}>
            {chunk.map(({ w, i }) => (
              <Word key={i} className={`text-[11cqw] font-black uppercase leading-none text-white ${i === idx ? "cp-glitch" : ""}`} style={{ textShadow: "0.8cqw 0 #ff2a4f, -0.8cqw 0 #22d3ee" }}>
                {w}
              </Word>
            ))}
          </div>
        ),
      };
    case "stacked": {
      const sizes = ["text-[7cqw]", "text-[13cqw]", "text-[8cqw]", "text-[14cqw]"];
      const group = WORDS.slice(idx < 4 ? 0 : 4, idx + 1);
      return {
        pos: "center",
        node: (
          <div className="flex flex-col items-center leading-[0.92]">
            {group.map((w, i) => (
              <span key={w + i} className={`cp-rise font-black uppercase tracking-[-0.03em] ${sizes[i % sizes.length]} ${i % 2 ? "text-white" : "text-[#ff8796]"}`} style={{ textShadow: shade }}>
                {w}
              </span>
            ))}
          </div>
        ),
      };
    }
    case "handwritten":
      return {
        pos: "low",
        node: (
          <p className="-rotate-2 px-[7cqw] text-center text-[10cqw] font-semibold leading-[1.05] text-white" style={{ fontFamily: '"Segoe Print", "Bradley Hand", "Chalkboard SE", "Comic Sans MS", cursive', textShadow: shade }}>
            {shown.join(" ")}
          </p>
        ),
      };
    case "split-color":
      return {
        pos: "center",
        node: (
          <div className={flex}>
            {chunk.map(({ w, i }) => (
              <Word key={i} className="text-[10cqw] font-extrabold uppercase leading-none" style={{ color: KEY.has(w) ? "#ff3350" : "#fff", textShadow: shade }}>
                {w}
              </Word>
            ))}
          </div>
        ),
      };
    default:
      return { pos: "center", node: <p className="text-[8cqw] font-bold text-white">{shown.join(" ")}</p> };
  }
}

const CSS = `
@keyframes cp-pop { 0% { transform: scale(0.4); opacity: 0 } 60% { transform: scale(1.18); opacity: 1 } 100% { transform: scale(1) } }
@keyframes cp-bounce { 0% { transform: translateY(-60%) scale(0.8); opacity: 0 } 45% { transform: translateY(8%) scale(1.05); opacity: 1 } 70% { transform: translateY(-6%) } 100% { transform: translateY(0) } }
@keyframes cp-punch { 0% { transform: scale(1.8); opacity: 0; filter: blur(4px) } 55% { transform: scale(0.94); opacity: 1; filter: blur(0) } 100% { transform: scale(1) } }
@keyframes cp-grad { to { background-position: 300% 0 } }
@keyframes cp-caret { 50% { opacity: 0 } }
@keyframes cp-flicker { 0%, 100% { opacity: 1 } 92% { opacity: 1 } 93% { opacity: 0.55 } 95% { opacity: 1 } 97% { opacity: 0.7 } }
@keyframes cp-marker { from { transform: scaleX(0) rotate(-1deg) } to { transform: scaleX(1) rotate(-1deg) } }
@keyframes cp-glitch { 0%, 100% { transform: translate(0) } 20% { transform: translate(-3%, 2%) skewX(-6deg) } 40% { transform: translate(3%, -1%) } 60% { transform: translate(-2%, 0) skewX(4deg) } 80% { transform: translate(1%, 1%) } }
@keyframes cp-rise { from { transform: translateY(40%); opacity: 0 } to { transform: translateY(0); opacity: 1 } }
@keyframes cp-bokeh { 0%, 100% { transform: translate(0, 0) } 50% { transform: translate(6%, -4%) } }
.cp-pop { animation: cp-pop 320ms cubic-bezier(0.34,1.56,0.64,1) both }
.cp-bounce { animation: cp-bounce 420ms cubic-bezier(0.34,1.56,0.64,1) both }
.cp-punch { animation: cp-punch 300ms cubic-bezier(0.16,1,0.3,1) both }
.cp-grad { animation: cp-grad 3s linear infinite }
.cp-caret { animation: cp-caret 0.8s steps(1) infinite }
.cp-flicker { animation: cp-flicker 3s linear infinite }
.cp-marker { transform-origin: left center; animation: cp-marker 380ms cubic-bezier(0.16,1,0.3,1) both }
.cp-glitch { animation: cp-glitch 260ms steps(2) both }
.cp-rise { animation: cp-rise 360ms cubic-bezier(0.16,1,0.3,1) both }
.cp-bokeh { animation: cp-bokeh 9s ease-in-out infinite }
.cp-still *, .cp-still { animation: none !important }
`;

function Frame({ seed, children, still, frameRef }: { seed: number; children: ReactNode; still?: boolean; frameRef?: React.Ref<HTMLDivElement> }) {
  const [a, b, c] = BACKGROUNDS[seed % BACKGROUNDS.length];
  return (
    <div ref={frameRef} className={`relative aspect-[9/16] w-full overflow-hidden rounded-[18px] [container-type:inline-size] ${still ? "cp-still" : ""}`} style={{ background: `radial-gradient(120% 80% at ${30 + (seed % 4) * 12}% 25%, ${b}, ${a} 55%, ${c})` }}>
      <style>{CSS}</style>
      {/* bokeh */}
      <div aria-hidden className="cp-bokeh absolute inset-0">
        <span className="absolute h-[22cqw] w-[22cqw] rounded-full blur-[4cqw]" style={{ left: `${10 + (seed * 17) % 50}%`, top: "12%", background: "rgba(255,120,140,0.28)" }} />
        <span className="absolute h-[14cqw] w-[14cqw] rounded-full blur-[3cqw]" style={{ left: `${55 + (seed * 7) % 30}%`, top: "22%", background: "rgba(255,220,200,0.22)" }} />
        <span className="absolute h-[10cqw] w-[10cqw] rounded-full blur-[2cqw]" style={{ left: "70%", top: `${40 + (seed * 5) % 20}%`, background: "rgba(227,23,55,0.3)" }} />
      </div>
      {/* speaker silhouette */}
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-[62%]">
        <span className="absolute left-1/2 top-[6%] h-[34cqw] w-[30cqw] -translate-x-1/2 rounded-[50%] bg-black/80" style={{ boxShadow: "inset -2cqw 1cqw 6cqw rgba(255,255,255,0.06)" }} />
        <span className="absolute bottom-0 left-1/2 h-[46%] w-[96cqw] -translate-x-1/2 rounded-t-[50%] bg-black/85" />
      </div>
      <div aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.25),transparent_30%,transparent_60%,rgba(0,0,0,0.55))]" />
      {children}
    </div>
  );
}

export function CaptionPreview({ styleId, playing = true }: { styleId: string; playing?: boolean }) {
  const isType = styleId === "typewriter";
  const steps = isType ? LINE.length + 12 : WORDS.length + PAUSE_STEPS;
  const { ref, step, still } = useStepClock(steps, isType ? 75 : 400, playing && styleId !== "custom");
  const seed = Math.max(0, CAPTION_STYLES.findIndex((s) => s.id === styleId)) + 1;

  if (styleId === "custom") {
    return (
      <div ref={ref} className="relative flex aspect-[9/16] w-full flex-col items-center justify-center gap-[3cqw] overflow-hidden rounded-[18px] border-2 border-dashed border-ink/25 bg-paper px-[8cqw] text-center [container-type:inline-size]">
        <span className="relative flex h-[22cqw] w-[22cqw] items-center justify-center rounded-full bg-white text-ink shadow-sm">
          <PencilLine className="h-[10cqw] w-[10cqw]" />
          <Sparkles className="absolute -right-[2cqw] -top-[2cqw] h-[8cqw] w-[8cqw] text-crimson" />
        </span>
        <p className="text-[7cqw] font-semibold leading-tight text-ink">Something else</p>
        <p className="text-[5.4cqw] leading-snug text-stone">None of these? Tell us after.</p>
      </div>
    );
  }

  const idx = still ? STATIC_IDX : Math.min(step, WORDS.length - 1);
  const chars = still ? 22 : Math.min(step, LINE.length);
  const { node, pos } = renderStyle(styleId, idx, chars);
  // The speaker's head spans ~42–61% of the frame height. Captions hang from just below
  // the chin (never over the face); classic subtitles stay near the bottom edge.
  const place = pos === "bottom" ? "top-[84%] -translate-y-1/2" : "top-[63%]";

  return (
    <Frame seed={seed} still={still} frameRef={ref}>
      <div aria-hidden className={`absolute inset-x-0 ${place}`}>
        {node}
      </div>
      <span className="sr-only">Example of the caption style {CAPTION_STYLES.find((s) => s.id === styleId)?.name ?? styleId}</span>
    </Frame>
  );
}
