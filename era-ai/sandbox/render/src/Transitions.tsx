import { AbsoluteFill, useCurrentFrame } from "remotion";
import { transitionStrength, transitionWindows } from "./cutTransitions";
import type { CutTransitionKind, RenderSpec } from "./types";

/** A cheap repeatable "random" number for a frame and a salt (no state, same every render). */
function hash(n: number): number {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

function Effect({ kind, s, frame }: { kind: CutTransitionKind; s: number; frame: number }) {
  switch (kind) {
    case "flash":
      return <AbsoluteFill style={{ backgroundColor: "#ffffff", opacity: s * s }} />;
    case "dip_black":
      return <AbsoluteFill style={{ backgroundColor: "#000000", opacity: Math.min(1, s * 1.4) }} />;
    case "film_burn":
      return (
        <AbsoluteFill
          style={{
            opacity: s,
            background: `radial-gradient(ellipse at ${30 + 40 * hash(frame)}% ${40 + 20 * hash(frame + 7)}%, rgba(255,250,235,1) 0%, rgba(255,170,60,0.95) 28%, rgba(220,60,20,0.75) 55%, rgba(60,0,0,0) 80%)`,
            mixBlendMode: "screen",
          }}
        />
      );
    case "glitch": {
      const bands = Array.from({ length: 7 }, (_, i) => {
        const r = hash(frame * 31 + i);
        return { top: `${Math.floor(r * 92)}%`, height: `${2 + Math.floor(hash(frame * 17 + i) * 9)}%`, shift: (hash(frame * 7 + i) - 0.5) * 18, color: ["#ff0040", "#00e5ff", "#ffffff"][i % 3] };
      });
      return (
        <AbsoluteFill style={{ opacity: s }}>
          {bands.map((b, i) => (
            <div key={i} style={{ position: "absolute", left: `${b.shift}%`, right: `${-b.shift}%`, top: b.top, height: b.height, backgroundColor: b.color, mixBlendMode: "difference", opacity: 0.85 }} />
          ))}
        </AbsoluteFill>
      );
    }
    case "whip":
      return (
        <AbsoluteFill
          style={{
            opacity: s,
            background: "repeating-linear-gradient(90deg, rgba(255,255,255,0.0) 0px, rgba(255,255,255,0.55) 18px, rgba(255,255,255,0.0) 46px)",
            transform: `translateX(${(frame % 4) * 25 - 50}%) scaleY(1.2)`,
            filter: "blur(6px)",
          }}
        />
      );
    case "zoom_blur":
      return (
        <AbsoluteFill
          style={{
            opacity: s,
            background: "radial-gradient(circle at 50% 50%, rgba(255,255,255,0.0) 18%, rgba(255,255,255,0.35) 45%, rgba(0,0,0,0.75) 100%)",
            transform: `scale(${1 + 0.25 * s})`,
          }}
        />
      );
  }
}

/** Every transition over a cut that covers this frame. */
export function CutTransitions({ spec }: { spec: RenderSpec }) {
  const frame = useCurrentFrame();
  const on = transitionWindows(spec).filter((w) => frame >= w.from && frame < w.until);
  if (!on.length) return null;
  return (
    <>
      {on.map((w, i) => (
        <Effect key={i} kind={w.kind} s={transitionStrength(frame, w.cut)} frame={frame} />
      ))}
    </>
  );
}
