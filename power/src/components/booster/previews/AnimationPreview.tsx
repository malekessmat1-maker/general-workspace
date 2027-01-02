"use client";

import { useEffect, useRef, useState } from "react";
import { Box, Scissors } from "lucide-react";

const CSS = `
.ap-root * { animation-duration: 5s; animation-iteration-count: infinite; animation-fill-mode: both; }
.ap-paused, .ap-paused * { animation-play-state: paused !important; }
.ap-still, .ap-still * { animation: none !important; }
@keyframes ap-cam { 0% { transform: scale(1.06) translateX(2%) } 100% { transform: scale(1.12) translateX(-2%) } }
@keyframes ap-enter { 0%, 6% { transform: translate3d(0, 60%, -220px) rotateX(70deg) rotateY(-120deg) scale(0.4); opacity: 0 }
  30% { transform: translate3d(0, -4%, 0) rotateX(12deg) rotateY(-20deg) scale(1.04); opacity: 1 }
  40%, 100% { transform: translate3d(0, 0, 0) rotateX(12deg) rotateY(0deg) scale(1); opacity: 1 } }
@keyframes ap-spin { from { transform: rotateY(0deg) } to { transform: rotateY(360deg) } }
@keyframes ap-float { 0%, 100% { transform: translateY(0) } 50% { transform: translateY(-6%) } }
@keyframes ap-shadow { 0%, 6% { opacity: 0; transform: translateX(-50%) scale(0.3) } 35%, 100% { opacity: 1; transform: translateX(-50%) scale(1) } }
@keyframes ap-glint { 0%, 30% { transform: translateX(-160%) skewX(-20deg) } 55%, 100% { transform: translateX(260%) skewX(-20deg) } }
@keyframes ap-label { 0%, 30% { opacity: 0; transform: translateY(6px) } 42%, 92% { opacity: 1; transform: translateY(0) } 100% { opacity: 0 } }
.ap-cam { animation-name: ap-cam; animation-duration: 10s !important; animation-direction: alternate; animation-timing-function: ease-in-out; }
.ap-enter { animation-name: ap-enter; animation-timing-function: cubic-bezier(0.16,1,0.3,1); transform-style: preserve-3d; }
.ap-spin { animation-name: ap-spin; animation-duration: 6s !important; animation-timing-function: linear; transform-style: preserve-3d; }
.ap-float { animation-name: ap-float; animation-duration: 3s !important; animation-timing-function: ease-in-out; transform-style: preserve-3d; }
.ap-shadow { animation-name: ap-shadow; animation-timing-function: cubic-bezier(0.16,1,0.3,1); }
.ap-glint { animation-name: ap-glint; animation-timing-function: ease-in-out; }
.ap-label { animation-name: ap-label; }
.ap-still .ap-enter { transform: rotateX(12deg) rotateY(-28deg); }
`;

function useLive(playing: boolean) {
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
  return { ref, cls: reduced || !playing ? "ap-still" : visible ? "" : "ap-paused" };
}

/** Shared shot: a softly lit studio set with a presenter, so "yes" and "no" read as the same edit. */
function Shot({ animated }: { animated: boolean }) {
  return (
    <div className={`${animated ? "ap-cam" : ""} absolute inset-0`} style={{ background: "radial-gradient(80% 110% at 70% 20%, #3a0d1a, #160709 55%, #0B0B0D)", transform: animated ? undefined : "scale(1.06)" }}>
      <span className="absolute inset-x-0 bottom-0 h-[34%] bg-[linear-gradient(180deg,#1b0a0e,#0B0B0D)]" />
      <span className="absolute bottom-[34%] left-0 right-0 h-px bg-white/10" />
      <span className="absolute bottom-[18%] left-[10%] h-[42%] aspect-[0.8] rounded-t-[48%] bg-black/85" />
      <span className="absolute bottom-[56%] left-[16.5%] h-[22%] aspect-square rounded-full bg-black/90" />
      <span className="absolute right-[10%] top-[10%] h-[26%] aspect-square rounded-full bg-[rgba(255,140,160,0.14)] blur-[14px]" />
    </div>
  );
}

function Object3D() {
  const face = "absolute inset-0 rounded-[18%]";
  return (
    <div className="absolute left-[56%] top-[20%] h-[42%] aspect-square" style={{ perspective: "420px" }}>
      <span className="ap-shadow absolute -bottom-[38%] left-1/2 h-[16%] w-[110%] rounded-[50%] bg-black/70 blur-[8px]" />
      <div className="ap-enter relative h-full w-full">
        <div className="ap-float relative h-full w-full">
          <div className="ap-spin relative h-full w-full">
            <span className={face} style={{ transform: "translateZ(22px)", background: "linear-gradient(135deg,#ff6a80 0%,#E31737 45%,#690E22 100%)", boxShadow: "inset 0 2px 0 rgba(255,255,255,0.45), 0 0 40px rgba(227,23,55,0.45)" }}>
              <span className="absolute inset-0 overflow-hidden rounded-[18%]">
                <span className="ap-glint absolute inset-y-0 left-0 w-[40%] bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.7),transparent)]" />
              </span>
              <svg viewBox="0 0 100 100" className="absolute inset-[24%]" aria-hidden>
                <path fill="#fff" d="M34 22 30 80h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z" />
              </svg>
            </span>
            <span className={face} style={{ transform: "translateZ(-22px) rotateY(180deg)", background: "linear-gradient(135deg,#8c1029,#3a0610)" }} />
            <span className="absolute inset-y-[6%] left-1/2 w-[44px] -translate-x-1/2 rounded-[10px] bg-[linear-gradient(90deg,#4a0815,#b0122d,#4a0815)]" style={{ transform: "translateX(-50%) rotateY(90deg)" }} />
          </div>
        </div>
      </div>
    </div>
  );
}

export function AnimationPreview({ choice, playing = true }: { choice: "yes" | "no"; playing?: boolean }) {
  const { ref, cls } = useLive(playing);
  const yes = choice === "yes";
  return (
    <div ref={ref} className={`ap-root relative aspect-video w-full overflow-hidden rounded-[18px] bg-[#0B0B0D] [container-type:inline-size] ${cls}`}>
      <style>{CSS}</style>
      <Shot animated={yes} />
      {yes && <Object3D />}
      <span aria-hidden className="absolute inset-x-0 top-0 h-[7%] bg-black" />
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-[7%] bg-black" />
      <span
        className={`${yes ? "ap-label" : ""} absolute bottom-[11%] left-[4%] z-10 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[clamp(8px,2cqw,12px)] font-medium backdrop-blur-sm ${yes ? "bg-[#E31737] text-white" : "bg-white/90 text-[#0B0B0D]"}`}
      >
        {yes ? <Box className="h-3 w-3" /> : <Scissors className="h-3 w-3" />}
        {yes ? "3D animation" : "Clean edit, no animations"}
      </span>
      <span className="sr-only">{yes ? "Example of an edit with a 3D animated element" : "The same shot as a clean edit without animations"}</span>
    </div>
  );
}
