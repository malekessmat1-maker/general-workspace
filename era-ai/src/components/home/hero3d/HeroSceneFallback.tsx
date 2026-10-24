import { cn } from "@/lib/cn";

/**
 * Static stand-in for the hero's 3D scene: the same composition (floating video frames and the
 * curved timeline ribbon) drawn with CSS 3D transforms. Shown while the scene loads, and as the
 * scene itself on phones, without WebGL, or with reduced motion before the still frame is ready.
 * Purely decorative; layout never depends on it.
 */

type Frame = { plate: string; className: string; words: [string, string]; tall?: boolean };

const floats = ["", "[animation-delay:-2s]", "[animation-delay:-4s]", "[animation-delay:-1s]"];

const frames: Frame[] = [
  { plate: "plate-dusk", words: ["Your", "idea"], className: "left-[3%] top-[17%] w-[21%] [transform:perspective(1400px)_rotateY(30deg)_rotateX(4deg)_rotateZ(-2deg)] max-md:left-[2%] max-md:top-[8%] max-md:w-[44%]" },
  { plate: "plate-coast", words: ["finished", "video"], tall: true, className: "left-[14%] top-[47%] w-[8.5%] [transform:perspective(1400px)_rotateY(22deg)_rotateZ(3deg)] max-md:hidden" },
  { plate: "plate-neon", words: ["Every", "look"], tall: true, className: "right-[13%] top-[21%] w-[10%] [transform:perspective(1400px)_rotateY(-26deg)_rotateZ(2deg)] max-md:right-[6%] max-md:top-[0%] max-md:w-[30%]" },
  { plate: "plate-studio", words: ["Captions", "pop"], className: "right-[2%] top-[52%] w-[18%] [transform:perspective(1400px)_rotateY(-32deg)_rotateZ(-2deg)] max-md:hidden" },
];

const lanes = [
  { color: "var(--track-motion)", clips: [[9, 20], [31, 43], [52, 60], [66, 79], [86, 94]] },
  { color: "var(--track-caption)", clips: [[6, 11], [12, 18], [22, 27], [29, 36], [44, 49], [50, 56], [62, 68], [70, 75], [84, 90]] },
  { color: "var(--track-footage)", clips: [[3, 19], [20, 41], [42, 58], [59, 80], [81, 97]] },
] as const;

export function HeroSceneFallback({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0", className)}>
      {frames.map((f, i) => (
        <div key={f.plate} className={cn("absolute rounded-[14px] motion-safe:animate-[ms-float_7s_ease-in-out_infinite]", floats[i], "bg-[#16161a] p-[5px] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.14)] ring-1 ring-white/10", f.className)}>
          <div className={cn("relative overflow-hidden rounded-[10px]", f.plate, f.tall ? "aspect-[9/16]" : "aspect-video")}>
            <span className="absolute bottom-[18%] left-1/2 flex -translate-x-1/2 items-center gap-[0.3em] whitespace-nowrap font-display text-[clamp(8px,1vw,15px)] font-extrabold text-white">
              {f.words[0]} <span className="rounded-[0.25em] bg-accent px-[0.25em] text-[#12110f]">{f.words[1]}</span>
            </span>
            <span className="absolute inset-x-[6%] bottom-[6%] h-[2px] bg-white/20">
              <span className="block h-full w-2/5 bg-white" />
            </span>
          </div>
        </div>
      ))}

      {/* Timeline ribbon */}
      <div className="absolute inset-x-[-6%] top-[68%] h-[17%] [perspective:900px] max-md:top-auto max-md:bottom-[4%] max-md:h-[46%]">
        <div className="absolute inset-0 rounded-[18px] border border-white/15 bg-[linear-gradient(180deg,rgba(40,40,46,0.95),rgba(16,16,20,0.95))] shadow-[0_30px_80px_-20px_rgba(255,90,31,0.35)] [transform:rotateX(52deg)]">
          <div className="absolute inset-x-0 top-0 h-2 [background-image:repeating-linear-gradient(90deg,rgba(255,255,255,0.3)_0_1px,transparent_1px_14px)]" />
          <div className="absolute inset-x-0 bottom-[10%] top-[14%] grid grid-rows-3 gap-[6%]">
            {lanes.map((l, i) => (
              <div key={i} className="relative">
                {l.clips.map(([a, b]) => (
                  <span
                    key={a}
                    className="absolute inset-y-0 rounded-[6px] opacity-90 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]"
                    style={{ left: `${a}%`, width: `${b - a}%`, background: l.color }}
                  />
                ))}
              </div>
            ))}
          </div>
          <span className="absolute -top-[12%] bottom-[-6%] left-[46%] w-[3px] rounded-full bg-[#ffd2b0] shadow-[0_0_24px_6px_rgba(255,90,31,0.6)]" />
        </div>
      </div>
    </div>
  );
}
