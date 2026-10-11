import type { ReactNode } from "react";
import type { SceneKind, SceneSpec } from "@/content/motionLibrary";
import { cn } from "@/lib/cn";
import { Grain, a, display, label, loop } from "./sceneKit";
import { Abstract, Character, Collage, GeoGrid, KineticStack, MapRoute, PhoneUI, Product, Splash, TitleCard } from "./variantScenes";

/**
 * Live, code-drawn preview of one Motion-library style. Every scene is pure
 * CSS/SVG sized in container units, so it fits any frame. Each element's
 * un-animated state is its finished frame, so reduced motion still reads.
 */
export function MotionStyleScene({ scene, ratio = "4/5", className, still }: { scene: SceneSpec; ratio?: string; className?: string; still?: boolean }) {
  const [bg, fg, ac, ac2] = scene.c;
  return (
    <div
      aria-hidden
      className={cn("relative isolate w-full overflow-hidden [container-type:size]", still && "[&_*]:[animation-play-state:paused]", className)}
      style={{ aspectRatio: ratio, background: bg, color: fg, ["--fg" as string]: fg, ["--ac" as string]: ac, ["--ac2" as string]: ac2, ["--bg" as string]: bg }}
    >
      {renderers[scene.kind](scene.t ?? [], scene.c, scene.v)}
    </div>
  );
}

type R = (t: readonly string[], c: SceneSpec["c"], v?: string) => ReactNode;

const renderers: Record<SceneKind, R> = {
  "kinetic-swap": (t) => {
    const w = [t[0] ?? "Plan", t[1] ?? "Build", t[2] ?? "Launch"];
    return (
      <div className="absolute inset-0 flex flex-col justify-center gap-[3cqh] px-[8%]">
        <span className={cn(label, "opacity-60")}>{t[3] ?? "Step"}</span>
        <div className={cn(display, "h-[1em] overflow-hidden")} style={{ fontSize: `${Math.min(17, 150 / Math.max(...w.map((x) => x.length)))}cqw` }}>
          <div style={a("ms-cycle3", "6s", 0, "cubic-bezier(.8,0,.2,1)")}>
            {[...w, w[0]].map((x, i) => <p key={i} className="h-[1em] whitespace-nowrap">{x}</p>)}
          </div>
        </div>
        <span className="block h-[1.4cqw] w-[34%] origin-left bg-[var(--ac)]" style={a("ms-grow-x", "2s")} />
      </div>
    );
  },
  "kinetic-stack": (t, c, v) => <KineticStack t={t} c={c} v={v} />,
  marquee: (t) => (
    <div className="absolute inset-0 flex flex-col justify-center gap-[4cqh] overflow-hidden">
      {[t[0] ?? "MOVE", t[1] ?? "FAST"].map((w, i) => (
        <div key={i} className="flex w-max" style={loop(i ? "ms-ticker-r" : "ms-ticker", "7s")}>
          {Array.from({ length: 6 }, (_, j) => (
            <span key={j} className={cn(display, "pr-[6cqw] text-[24cqw] uppercase")} style={{ color: j % 2 ? "transparent" : i ? "var(--ac)" : "var(--fg)", WebkitTextStroke: j % 2 ? "0.3cqw var(--fg)" : undefined }}>
              {w}
            </span>
          ))}
        </div>
      ))}
      <span className="absolute inset-x-0 top-1/2 h-[1.2cqw] -translate-y-1/2 bg-[var(--ac2)]" />
    </div>
  ),
  "bar-chart": (t) => (
    <div className="absolute inset-0 flex flex-col px-[9%] py-[10%]">
      <span className={cn(display, "text-[16cqw]")} style={a("ms-in-up", "6s")}>{t[0] ?? "+48%"}</span>
      <span className="mt-[1cqh] text-[4cqw] opacity-70">{t[1] ?? "Growth"}</span>
      <div className="mt-auto flex h-[48%] items-end gap-[4%] border-b-[0.5cqw] border-[var(--fg)]/40">
        {[38, 55, 47, 72, 96].map((h, i) => (
          <span key={i} className="flex-1 origin-bottom rounded-t-[1cqw]" style={{ height: `${h}%`, background: i === 4 ? "var(--ac)" : "var(--ac2)", ...a("ms-grow-y", "6s", i * 0.12) }} />
        ))}
      </div>
    </div>
  ),
  "line-chart": (t) => (
    <div className="absolute inset-0 flex flex-col px-[9%] py-[10%]">
      <span className={cn(display, "text-[15cqw]")}>{t[0] ?? "+13.5%"}</span>
      <span className="mt-[1cqh] text-[4cqw] opacity-70">{t[1] ?? "this quarter"}</span>
      <svg viewBox="0 0 100 60" className="mt-auto w-full overflow-visible" fill="none">
        {[15, 30, 45].map((y) => <line key={y} x1="0" x2="100" y1={y} y2={y} stroke="currentColor" strokeOpacity=".12" strokeWidth=".4" />)}
        <path d="M0 52 L16 44 L30 47 L46 30 L60 34 L76 16 L100 6 L100 60 L0 60Z" fill="var(--ac)" fillOpacity=".14" />
        <path d="M0 52 L16 44 L30 47 L46 30 L60 34 L76 16 L100 6" stroke="var(--ac)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" pathLength={100} strokeDasharray="100" style={a("ms-draw", "5s")} />
        <circle cx="100" cy="6" r="2.4" fill="var(--ac)" style={loop("ms-pulse", "1.6s", "ease-in-out")} />
      </svg>
    </div>
  ),
  donut: (t) => (
    <div className="absolute inset-0 flex items-center justify-center">
      <svg viewBox="0 0 100 100" className="w-[64%] -rotate-90">
        <circle cx="50" cy="50" r="40" stroke="var(--ac2)" strokeWidth="12" fill="none" />
        <circle cx="50" cy="50" r="40" stroke="var(--ac)" strokeWidth="12" fill="none" pathLength={100} strokeDasharray="72 100" style={a("ms-arc", "5s")} />
      </svg>
      <span className={cn(display, "absolute text-[14cqw]")}>{t[0] ?? "72%"}</span>
    </div>
  ),
  "phone-ui": (t, c, v) => <PhoneUI t={t} c={c} v={v} />,
  "product-spin": (t, c, v) => <Product t={t} c={c} v={v} />,
  "map-route": (t, c, v) => <MapRoute t={t} c={c} v={v} />,
  "lower-third": (t) => (
    <div className="absolute inset-0">
      <div className="absolute inset-0" style={{ background: "radial-gradient(70% 55% at 50% 38%, color-mix(in srgb, var(--fg) 16%, transparent), transparent 70%), linear-gradient(180deg, transparent 50%, rgba(0,0,0,.45))" }} />
      <span className="absolute left-1/2 top-[22%] h-[44%] w-[40%] -translate-x-1/2 rounded-t-full bg-[var(--ac2)] opacity-80" />
      <span className="absolute left-1/2 top-[12%] size-[22cqw] -translate-x-1/2 rounded-full bg-[var(--ac2)] opacity-90" />
      <div className="absolute bottom-[12%] left-[7%] flex overflow-hidden" style={a("ms-in-left", "6s", 0, "cubic-bezier(.7,0,.2,1)")}>
        <span className="w-[1.6cqw] bg-[var(--ac)]" />
        <div className="bg-[var(--fg)] px-[3.5cqw] py-[2.2cqw] text-[var(--bg)]">
          <p className="text-[5.4cqw] font-bold leading-tight">{t[0] ?? "Alex Morgan"}</p>
          <p className="text-[3.4cqw] opacity-70">{t[1] ?? "Founder"}</p>
        </div>
      </div>
    </div>
  ),
  "logo-sting": (t) => (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-[4cqh]">
      <span className="absolute left-1/2 top-[42%] size-[60cqw] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--ac)] opacity-30 blur-[8cqw]" style={loop("ms-pulse", "3s", "ease-in-out")} />
      <svg viewBox="0 0 100 100" className="relative w-[40%]" fill="none">
        <circle cx="50" cy="50" r="44" stroke="var(--ac)" strokeWidth="3" pathLength={100} strokeDasharray="100" style={a("ms-draw", "5s")} />
        <path d="M30 64 L50 28 L70 64 Z" stroke="var(--fg)" strokeWidth="4" strokeLinejoin="round" pathLength={100} strokeDasharray="100" style={a("ms-draw", "5s", 0.4)} />
        <circle cx="50" cy="52" r="6" fill="var(--ac)" style={{ ...a("ms-pop", "5s", 1.2), transformOrigin: "50px 52px" }} />
      </svg>
      {t[0] ? <span className="relative font-display text-[7cqw] font-bold tracking-[0.06em]" style={a("ms-in-up", "5s", 1.4)}>{t[0]}</span> : null}
      <span className="absolute inset-y-0 w-[16%] -skew-x-12 bg-white/10 blur-[2cqw]" style={loop("ms-sweep", "5s", "ease-in-out")} />
    </div>
  ),
  "shape-wipe": (t, c) => (
    <div className="absolute inset-0 overflow-hidden">
      <span className="absolute -left-[20%] top-[8%] size-[90cqw] rounded-full" style={{ background: c[2], ...a("ms-wipe", "6s", 0, "cubic-bezier(.8,0,.2,1)") }} />
      <span className="absolute -right-[10%] bottom-[-10%] h-[60%] w-[80%] rotate-12" style={{ background: c[3], ...a("ms-wipe", "6s", 0.25, "cubic-bezier(.8,0,.2,1)") }} />
      <span className="absolute left-[30%] top-[30%] size-[46cqw] rounded-full border-[3cqw]" style={{ borderColor: c[1], ...a("ms-wipe", "6s", 0.5, "cubic-bezier(.8,0,.2,1)") }} />
      <span className={cn(display, "absolute bottom-[8%] left-[8%] rounded-[1.5cqw] px-[2.5cqw] py-[1cqw] text-[15cqw]")} style={{ color: c[0], background: c[1], ...a("ms-pop", "6s", 0.9) }}>{t[0] ?? "Next"}</span>
    </div>
  ),
  "geo-grid": (t, c, v) => <GeoGrid t={t} c={c} v={v} />,
  countdown: (t) => (
    <div className="absolute inset-0 flex flex-col items-center justify-center">
      <svg viewBox="0 0 100 100" className="absolute w-[76%] -rotate-90" fill="none">
        <circle cx="50" cy="50" r="46" stroke="var(--ac2)" strokeWidth="2" />
        <circle cx="50" cy="50" r="46" stroke="var(--ac)" strokeWidth="2.6" pathLength={100} strokeDasharray="100" style={a("ms-draw", "2s", 0, "linear")} />
      </svg>
      <div className={cn(display, "h-[1em] overflow-hidden text-[34cqw] tabular-nums")}>
        <div style={a("ms-cycle3", "6s", 0, "cubic-bezier(.8,0,.2,1)")}>
          {[t[0] ?? "3", t[1] ?? "2", t[2] ?? "1", t[0] ?? "3"].map((x, i) => <p key={i} className="h-[1em] text-center">{x}</p>)}
        </div>
      </div>
      <span className={cn(label, "mt-[3cqh] text-[var(--ac)]")}>{t[3] ?? "days to go"}</span>
    </div>
  ),
  "sale-burst": (t) => (
    <div className="absolute inset-0 flex flex-col items-center justify-center">
      <span className="absolute size-[92cqw] bg-[var(--ac)]" style={{ clipPath: "polygon(50% 0,58% 32%,85% 15%,68% 42%,100% 50%,68% 58%,85% 85%,58% 68%,50% 100%,42% 68%,15% 85%,32% 58%,0 50%,32% 42%,15% 15%,42% 32%)", ...loop("ms-spin", "18s") }} />
      <span className="absolute size-[64cqw] rounded-full bg-[var(--ac2)]" />
      <span className={cn(display, "relative text-[24cqw] uppercase")} style={a("ms-pop", "5s")}>{t[0] ?? "SALE"}</span>
      <span className="relative mt-[1cqh] rotate-[-6deg] rounded-[1.5cqw] bg-[var(--fg)] px-[3cqw] py-[1cqw] text-[6cqw] font-bold text-[var(--bg)]" style={a("ms-pop", "5s", 0.5)}>{t[1] ?? "-50%"}</span>
    </div>
  ),
  versus: (t, c) => (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-y-0 left-0 w-[60%]" style={{ background: c[2], clipPath: "polygon(0 0,100% 0,70% 100%,0 100%)", ...a("ms-from-left", "5s", 0, "cubic-bezier(.8,0,.2,1)") }} />
      <div className="absolute inset-y-0 right-0 w-[60%]" style={{ background: c[3], clipPath: "polygon(30% 0,100% 0,100% 100%,0 100%)", ...a("ms-from-right", "5s", 0, "cubic-bezier(.8,0,.2,1)") }} />
      <span className={cn(display, "absolute left-[8%] top-[14%] text-[14cqw] uppercase")}>{t[0] ?? "HOME"}</span>
      <span className={cn(display, "absolute bottom-[14%] right-[8%] text-[14cqw] uppercase")}>{t[1] ?? "AWAY"}</span>
      <span className={cn(display, "absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-[26cqw] italic")} style={{ color: c[1], textShadow: "0 1cqw 0 rgba(0,0,0,.35)", ...a("ms-slam", "5s", 0.6) }}>VS</span>
      <Grain />
    </div>
  ),
  breaking: (t) => (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute left-1/2 top-[34%] size-[70cqw] -translate-x-1/2 -translate-y-1/2">
        {[0, 1, 2].map((i) => (
          <span key={i} className="absolute inset-0 rounded-full border-[0.5cqw] border-[var(--ac2)]" style={{ transform: `rotateX(${60 + i * 8}deg) rotateZ(${i * 40}deg)`, ...loop("ms-spin", `${8 + i * 3}s`) }} />
        ))}
        <span className="absolute inset-[22%] rounded-full" style={{ background: "radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--fg) 60%, var(--ac2)), var(--ac2) 60%, var(--bg))" }} />
      </div>
      <div className="absolute inset-x-0 bottom-[20%]" style={a("ms-in-left", "6s", 0.2, "cubic-bezier(.7,0,.2,1)")}>
        <span className="inline-block bg-[var(--ac)] px-[4cqw] py-[1.6cqw] font-display text-[7cqw] font-extrabold uppercase italic text-white">{t[0] ?? "BREAKING NEWS"}</span>
      </div>
      <div className="absolute inset-x-0 bottom-0 flex h-[12%] items-center overflow-hidden bg-[var(--fg)] text-[var(--bg)]">
        <span className="z-10 h-full bg-[var(--ac)] px-[3cqw] py-[2.5cqw] font-mono text-[3.4cqw] font-bold text-white">LIVE</span>
        <div className="flex w-max whitespace-nowrap" style={loop("ms-ticker", "12s")}>
          {[0, 1].map((k) => <span key={k} className="px-[4cqw] text-[4cqw] font-medium">{t[1] ?? "Live coverage continues"} · {t[1] ?? "Live coverage continues"} ·</span>)}
        </div>
      </div>
    </div>
  ),
  collage: (t, c, v) => <Collage t={t} c={c} v={v} />,
  character: (t, c, v) => <Character t={t} c={c} v={v} />,
  "blob-3d": (t, c, v) => <Abstract t={t} c={c} v={v} />,
  "title-card": (t, c, v) => <TitleCard t={t} c={c} v={v} />,
  "caption-hook": (t) => (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0" style={{ background: "radial-gradient(60% 45% at 50% 35%, color-mix(in srgb, var(--fg) 18%, transparent), transparent 70%), linear-gradient(180deg, transparent 40%, rgba(0,0,0,.6))" }} />
      <span className="absolute left-1/2 top-[20%] h-[48%] w-[48%] -translate-x-1/2 rounded-t-full bg-[color-mix(in_srgb,var(--fg)_14%,transparent)]" />
      <span className="absolute inset-x-[5%] top-[4%] h-[1cqw] overflow-hidden rounded-full bg-white/25"><span className="block h-full origin-left bg-[var(--ac)]" style={a("ms-grow-x", "6s", 0, "linear")} /></span>
      <div className="absolute inset-x-[6%] bottom-[16%] text-center font-display text-[11cqw] font-extrabold uppercase leading-[1.05]">
        <span className="inline-block" style={a("ms-pop", "5s", 0)}>{t[0] ?? "Wait for"}</span>{" "}
        <span className="inline-block rounded-[1.5cqw] bg-[var(--ac)] px-[2cqw] text-[var(--bg)]" style={a("ms-pop", "5s", 0.4)}>{t[1] ?? "the end"}</span>
      </div>
      <span className="absolute right-[8%] top-[14%] flex size-[16cqw] rotate-12 items-center justify-center rounded-full bg-[var(--ac2)] font-display text-[9cqw] font-extrabold text-white" style={a("ms-pop", "5s", 0.8)}>!</span>
    </div>
  ),
  "before-after": (t) => (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 grayscale" style={{ background: "linear-gradient(160deg, color-mix(in srgb, var(--bg) 70%, #888), color-mix(in srgb, var(--bg) 50%, #444))" }} />
      <div className="absolute inset-0" style={{ background: "linear-gradient(160deg, var(--ac), var(--ac2))", ...a("ms-reveal", "6s", 0, "cubic-bezier(.7,0,.3,1)") }} />
      <span className="absolute left-1/2 top-[18%] h-[56%] w-[44%] -translate-x-1/2 rounded-t-full bg-black/35" />
      <span className={cn(label, "absolute left-[6%] top-[6%] rounded-full bg-black/50 px-[2.5cqw] py-[1cqw] text-white")}>Before</span>
      <span className={cn(label, "absolute right-[6%] top-[6%] rounded-full bg-white px-[2.5cqw] py-[1cqw] text-black")}>After</span>
      <div className="absolute inset-x-[6%] bottom-[12%] text-center font-display text-[10cqw] font-extrabold leading-none text-white [text-shadow:0_0.6cqw_0_rgba(0,0,0,.4)]">
        <span className="block text-[5cqw] font-semibold opacity-90">{t[0] ?? "this"}</span>
        {t[1] ?? "transition"}
      </div>
    </div>
  ),
  waveform: (t) => (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-[5cqh]">
      <div className="relative flex size-[34cqw] items-center justify-center rounded-full bg-[var(--ac2)]">
        <span className="absolute inset-0 rounded-full border-[0.8cqw] border-[var(--ac)]" style={loop("ms-ring", "2s", "ease-out")} />
        <svg viewBox="0 0 24 24" className="w-[44%]" fill="none" stroke="var(--ac)" strokeWidth="1.8" strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" fill="var(--ac)" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
      </div>
      <div className="flex h-[14%] w-[76%] items-center justify-between">
        {Array.from({ length: 22 }, (_, i) => (
          <span key={i} className="w-[1.6cqw] origin-center rounded-full bg-[var(--ac)]" style={{ height: `${30 + ((i * 37) % 70)}%`, ...loop("ms-eq", `${0.8 + (i % 5) * 0.15}s`, "ease-in-out") }} />
        ))}
      </div>
      <span className="font-display text-[7cqw] font-bold">{t[0] ?? "The Show"}</span>
    </div>
  ),
  building: (t) => (
    <div className="absolute inset-0 overflow-hidden">
      <span className="absolute right-[12%] top-[12%] size-[22cqw] rounded-full bg-[var(--ac)] opacity-80" />
      <svg viewBox="0 0 100 125" className="absolute inset-0 size-full" fill="none" stroke="var(--fg)" strokeWidth=".8">
        <path d="M30 118 V36 H62 V118" pathLength={100} strokeDasharray="100" style={a("ms-draw", "6s")} />
        <path d="M62 118 V60 H82 V118" pathLength={100} strokeDasharray="100" style={a("ms-draw", "6s", 0.3)} />
        {Array.from({ length: 9 }, (_, i) => <line key={i} x1="34" x2="58" y1={44 + i * 8} y2={44 + i * 8} strokeOpacity=".5" />)}
        <rect x="34" y="68" width="24" height="7" fill="var(--ac)" fillOpacity=".55" stroke="none" style={loop("ms-blink-row", "3s", "ease-in-out")} />
        <line x1="6" x2="94" y1="118" y2="118" strokeWidth="1.2" />
      </svg>
      <div className="absolute bottom-[20%] left-[6%] rounded-[1.5cqw] bg-[var(--fg)] px-[3cqw] py-[2cqw] text-[var(--bg)]" style={a("ms-in-up", "6s", 1)}>
        <p className="font-display text-[6cqw] font-bold leading-none">{t[0] ?? "The Residence"}</p>
        <p className="mt-[1cqw] text-[3.4cqw] text-[var(--ac)]">{t[1] ?? "now selling"}</p>
      </div>
    </div>
  ),
  money: (t) => (
    <div className="absolute inset-0 overflow-hidden">
      {Array.from({ length: 8 }, (_, i) => (
        <span key={i} className="absolute top-0 h-[7cqw] w-[13cqw] rounded-[0.8cqw] border-[0.4cqw] border-[var(--ac)] bg-[var(--ac2)]" style={{ left: `${(i * 13) % 90}%`, ...loop("ms-fall", `${4 + (i % 4)}s`, "linear"), animationDelay: `${-i * 0.7}s` }} />
      ))}
      <div className="absolute inset-x-[6%] top-1/2 -translate-y-1/2 text-center">
        <p className={cn(display, "text-[13cqw] tabular-nums")} style={a("ms-count-in", "5s")}>{t[0] ?? "$1,000,000"}</p>
        <p className="mt-[2cqh] text-[4.4cqw] opacity-75">{t[1] ?? "and counting"}</p>
        <span className="mx-auto mt-[3cqh] block w-max rounded-full bg-[var(--ac)] px-[3cqw] py-[1cqw] text-[4cqw] font-bold text-[var(--bg)]" style={a("ms-pop", "5s", 0.6)}>▲</span>
      </div>
    </div>
  ),
  lyric: (t) => {
    const words = t.length ? t : ["SAY", "IT", "LOUD", "NOW"];
    const pos = [["8%", "12%", "-6deg"], ["44%", "30%", "4deg"], ["10%", "52%", "-2deg"], ["40%", "72%", "6deg"]];
    return (
      <div className="absolute inset-0 overflow-hidden">
        <span className="absolute inset-0 bg-[var(--ac)]" style={loop("ms-flash", "1.5s", "steps(1)")} />
        {words.slice(0, 4).map((w, i) => (
          <span key={i} className={cn(display, "absolute text-[18cqw] uppercase")} style={{ left: pos[i][0], top: pos[i][1], rotate: pos[i][2], color: i % 2 ? "var(--ac)" : "var(--fg)", ...a("ms-slam", "4s", i * 0.35) }}>
            {w}
          </span>
        ))}
        <Grain />
      </div>
    );
  },
  "ui-cursor": (t) => (
    <div className="absolute inset-0">
      <div className="absolute inset-x-[7%] top-[14%] bottom-[18%] overflow-hidden rounded-[3cqw] border-[0.4cqw] border-[var(--ac2)] bg-[color-mix(in_srgb,var(--fg)_6%,var(--bg))] shadow-[0_3cqw_6cqw_rgba(0,0,0,0.25)]">
        <div className="flex gap-[1.2cqw] border-b-[0.4cqw] border-[var(--ac2)] p-[2.4cqw]">{[0, 1, 2].map((i) => <span key={i} className="size-[2cqw] rounded-full bg-[var(--ac2)]" />)}</div>
        <div className="flex h-full">
          <div className="w-[26%] space-y-[2cqw] border-r-[0.4cqw] border-[var(--ac2)] p-[2.4cqw]">{[70, 50, 60, 40].map((w, i) => <span key={i} className="block h-[1.6cqw] rounded-full bg-[var(--ac2)]" style={{ width: `${w}%` }} />)}</div>
          <div className="flex-1 p-[3cqw]">
            <p className="text-[5cqw] font-semibold">{t[0] ?? "Dashboard"}</p>
            <div className="mt-[3cqw] grid grid-cols-2 gap-[2cqw]">{[0, 1, 2, 3].map((i) => <span key={i} className="h-[10cqw] rounded-[1.5cqw] bg-[var(--ac2)]" style={a("ms-in-up", "6s", i * 0.1)} />)}</div>
            <span className="mt-[3cqw] inline-block rounded-full bg-[var(--ac)] px-[4cqw] py-[1.6cqw] text-[3.6cqw] font-semibold text-[var(--bg)]" style={loop("ms-press", "6s", "ease-in-out")}>Continue</span>
          </div>
        </div>
      </div>
      <svg viewBox="0 0 24 24" className="absolute left-[44%] top-[60%] w-[7cqw] drop-shadow" style={loop("ms-cursor", "6s", "ease-in-out")}><path d="M4 2l15 9-7 1.5L9 20z" fill="#111" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" /></svg>
      <span className="absolute bottom-[6%] left-1/2 -translate-x-1/2 rounded-full bg-[var(--fg)] px-[3cqw] py-[1.2cqw] text-[3.4cqw] font-semibold text-[var(--bg)]" style={a("ms-pop", "6s", 3.4)}>✓ Saved</span>
    </div>
  ),
  scoreboard: (t) => (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute left-[6%] top-[6%] flex overflow-hidden rounded-[1cqw] text-[3.6cqw] font-bold">
        <span className="bg-[var(--fg)] px-[2cqw] py-[1cqw] text-[var(--bg)]">{t[1] ?? "2 – 1"}</span>
        <span className="bg-[var(--ac)] px-[2cqw] py-[1cqw] text-[var(--bg)] tabular-nums">88′</span>
      </div>
      <div className="absolute inset-x-0 top-[24%] text-center">
        {[0, 1, 2].map((i) => (
          <p key={i} className={cn(display, "text-[22cqw] uppercase italic")} style={{ color: i === 1 ? "var(--ac)" : "transparent", WebkitTextStroke: i === 1 ? undefined : "0.3cqw var(--fg)", ...a("ms-slam", "4s", i * 0.1) }}>
            {t[0] ?? "GOAL!"}
          </p>
        ))}
      </div>
      <span className="absolute bottom-[10%] left-[20%] size-[12cqw] rounded-full border-[0.6cqw] border-[var(--fg)] bg-[var(--ac2)]" style={loop("ms-bounce", "1.2s", "cubic-bezier(.5,0,.5,1)")} />
    </div>
  ),
  whiteboard: (t) => (
    <div className="absolute inset-0">
      <svg viewBox="0 0 100 125" className="absolute inset-0 size-full" fill="none" stroke="var(--fg)" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M50 18 C36 18 30 30 33 40 C35 47 42 50 42 58 H58 C58 50 65 47 67 40 C70 30 64 18 50 18Z" pathLength={100} strokeDasharray="100" style={a("ms-draw", "6s")} />
        <path d="M43 63 H57 M45 68 H55" pathLength={100} strokeDasharray="100" style={a("ms-draw", "6s", 0.5)} />
        <path d="M50 6 V11 M28 14 l4 4 M72 14 l-4 4 M20 34 h5 M80 34 h-5" stroke="var(--ac)" pathLength={100} strokeDasharray="100" style={a("ms-draw", "6s", 0.9)} />
        <path d="M18 92 C30 84 40 98 52 90 S74 84 84 92" stroke="var(--ac)" strokeWidth="1.8" pathLength={100} strokeDasharray="100" style={a("ms-draw", "6s", 1.2)} />
        <path d="M78 86 l6 6 -7 3" stroke="var(--ac)" strokeWidth="1.8" pathLength={100} strokeDasharray="100" style={a("ms-draw", "6s", 1.6)} />
      </svg>
      <span className="absolute inset-x-0 bottom-[10%] text-center font-serif text-[8cqw] italic" style={a("ms-in-up", "6s", 1.8)}>{t[0] ?? "big idea"}</span>
      <span className="absolute left-[8%] top-[60%] h-[12%] w-[14%] rounded-[1cqw] bg-[var(--ac2)] opacity-80 rotate-[-6deg]" />
    </div>
  ),
  steps: (t) => (
    <div className="absolute inset-0 flex flex-col justify-center gap-[5cqh] px-[10%]">
      <span className="absolute bottom-[22%] left-[calc(10%+5cqw)] top-[22%] w-[0.6cqw] origin-top bg-[var(--ac2)]" style={a("ms-grow-y", "6s", 0, "linear")} />
      {[t[0] ?? "Plan", t[1] ?? "Shoot", t[2] ?? "Post"].map((s, i) => (
        <div key={i} className="relative flex items-center gap-[4cqw]" style={a("ms-in-left-soft", "6s", 0.3 + i * 0.35)}>
          <span className="flex size-[10cqw] shrink-0 items-center justify-center rounded-full bg-[var(--ac)] font-display text-[5cqw] font-bold text-[var(--bg)]">{i + 1}</span>
          <span className="flex-1 rounded-[2cqw] bg-[color-mix(in_srgb,var(--fg)_7%,transparent)] px-[4cqw] py-[3cqw] font-display text-[7cqw] font-bold">{s}</span>
        </div>
      ))}
    </div>
  ),
  splash: (t, c, v) => <Splash t={t} c={c} v={v} />,
};
