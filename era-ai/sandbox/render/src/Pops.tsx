import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { ReactNode } from "react";
import { captionTopPx } from "./captionStyle";
import { textPopTop } from "./faceroom";
import { parseFigure } from "./figure";
import { fonts, isArabic } from "./fonts";
import { TextPop } from "./Scenes";
import type { RenderScene, RenderSpec } from "./types";

/**
 * The planner's graphics over the footage, just above the captions and clear of faces:
 *
 *   StatPop    a figure counts up inside a ring that draws itself, with what it counts under it ("3" "seconds")
 *   KeyPhrase  the few words that carry a line, on a card: a bar grows, the words rise in one by one, a rule sweeps under
 *
 * Each has its own dark ground, so it reads on any footage, and is a pure function of the frame.
 */

const YELLOW = "#FFD60A";
const GROUND = "rgba(10,11,16,0.92)";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const outCubic = Easing.out(Easing.cubic);
/** Era's default blue is hard to see on a dark ground; a colour the plan asked for is kept. */
const accentOf = (scene: RenderScene) => (scene.palette.accent === "#5B7CFF" ? YELLOW : scene.palette.accent);

/** A box `h` px tall above the captions, moved off a face when there is one there. */
function Placed({ scene, spec, h, opacity, children }: { scene: RenderScene; spec: RenderSpec; h: number; opacity: number; children: ReactNode }) {
  const { width, height } = useVideoConfig();
  const min = Math.min(width, height);
  const floor = Math.max(height * spec.safe.bottom, captionTopPx(spec, scene.start, scene.end, width, height, fonts) + min * 0.03);
  const pad = Math.max(floor, Math.min(floor + min * 0.05, height * (1 - spec.safe.top) - h));
  const top = spec.faces ? textPopTop(spec, scene.start, scene.end, width, height, pad, h, floor) : null;
  return (
    <AbsoluteFill style={{
      paddingLeft: width * spec.safe.left, paddingRight: width * spec.safe.right, alignItems: "center", opacity,
      ...(top === null ? { justifyContent: "flex-end", paddingBottom: pad } : { justifyContent: "flex-start", paddingTop: top }),
    }}>{children}</AbsoluteFill>
  );
}

function useBeat(scene: RenderScene) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const len = Math.max(1, Math.round((scene.end - scene.start) * fps));
  return { frame, fps, len, min: Math.min(width, height), width, out: interpolate(frame, [len - 6, len], [1, 0], clamp) };
}

export function StatPop({ scene, spec }: { scene: RenderScene; spec: RenderSpec }) {
  const { frame, fps, len, min, out } = useBeat(scene);
  const accent = accentOf(scene);
  const [figure, label = ""] = scene.keywords;
  const fig = parseFigure(figure);
  // A small whole number ticks through every step; a larger one races up and settles.
  const done = Math.min(len * 0.5, fps * 0.7);
  const k = interpolate(frame, [2, done], [0, 1], { ...clamp, easing: outCubic });
  const year = /^(19|20)\d\d$/.test(figure); // a year is a name, not an amount: it doesn't count up
  const shown = fig && !year
    ? `${fig.prefix}${(fig.value * k).toLocaleString("en-US", { minimumFractionDigits: fig.decimals, maximumFractionDigits: fig.decimals, useGrouping: figure.includes(",") })}${fig.suffix}`
    : figure;
  const d = min * 0.36;
  const stroke = d * 0.045;
  const r = d / 2 - stroke;
  const round = 2 * Math.PI * r;
  const pop = spring({ frame, fps, config: { damping: 12, stiffness: 190, mass: 0.7 } });
  const land = interpolate(frame, [done - 1, done + 2, done + 9], [1, 1.12, 1], clamp);
  const pulse = interpolate(frame, [done, done + fps * 0.5], [0, 1], { ...clamp, easing: outCubic });
  const size = d * (figure.length <= 2 ? 0.5 : figure.length <= 4 ? 0.34 : figure.length <= 6 ? 0.24 : 0.16);
  return (
    <Placed scene={scene} spec={spec} h={d} opacity={out}>
      <div style={{ position: "relative", width: d, height: d, transform: `scale(${(0.5 + 0.5 * pop) * (0.94 + 0.06 * out)})` }}>
        <div style={{ position: "absolute", inset: 0, borderRadius: "50%", border: `${stroke * 0.6}px solid ${accent}`, opacity: pulse > 0 && pulse < 1 ? 0.7 * (1 - pulse) : 0, transform: `scale(${1 + 0.28 * pulse})` }} />
        <svg width={d} height={d} style={{ position: "absolute", inset: 0, filter: `drop-shadow(0 ${d * 0.04}px ${d * 0.08}px rgba(0,0,0,0.4))` }}>
          <circle cx={d / 2} cy={d / 2} r={d / 2 - stroke * 0.4} fill={GROUND} />
          <circle cx={d / 2} cy={d / 2} r={r} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth={stroke} />
          <circle cx={d / 2} cy={d / 2} r={r} fill="none" stroke={accent} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={round} strokeDashoffset={round * (1 - k)} transform={`rotate(-90 ${d / 2} ${d / 2})`} />
        </svg>
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
          <div style={{ fontFamily: fonts.anton, fontSize: size, lineHeight: 1.05, color: "#FFFFFF", transform: `scale(${land})`, whiteSpace: "nowrap" }}>{shown}</div>
          {label && (
            <div style={{
              fontFamily: isArabic(label, spec.language) ? fonts.arabic : fonts.montserrat, fontWeight: 800, fontSize: Math.min(d * 0.105, (d * 0.88) / Math.max(1, label.length)), color: accent,
              textTransform: "uppercase", letterSpacing: isArabic(label, spec.language) ? "normal" : "0.06em", lineHeight: 1.2, whiteSpace: "nowrap",
              opacity: interpolate(frame, [6, 12], [0, 1], clamp), transform: `translateY(${interpolate(frame, [6, 14], [d * 0.05, 0], { ...clamp, easing: outCubic })}px)`,
            }}>{label}</div>
          )}
        </div>
      </div>
    </Placed>
  );
}

export function KeyPhrase({ scene, spec }: { scene: RenderScene; spec: RenderSpec }) {
  const { frame, fps, min, width, out } = useBeat(scene);
  const accent = accentOf(scene);
  const text = scene.keywords.join(" ");
  const arabic = isArabic(text, spec.language);
  const words = text.split(/\s+/);
  const room = width * (1 - spec.safe.left - spec.safe.right);
  // On one line when it fits at a good size, else two.
  const size = Math.min(min * 0.092, Math.max(min * 0.066, (room * 0.8) / (text.length * (arabic ? 0.5 : 0.47))));
  const lines = text.length * size * (arabic ? 0.5 : 0.47) > room * 0.84 ? 2 : 1;
  const pad = size * 0.42;
  const open = interpolate(frame, [0, 9], [0, 1], { ...clamp, easing: Easing.out(Easing.exp) });
  const sweep = interpolate(frame, [8 + words.length * 2, 20 + words.length * 2], [0, 1], { ...clamp, easing: outCubic });
  const side = arabic ? "right" : "left";
  const bar = size * 0.16;
  // The card opens from the bar's side, and closes the same way.
  const shut = (1 - open * (0.4 + 0.6 * out)) * 100;
  return (
    <Placed scene={scene} spec={spec} h={lines * size * 1.2 + pad * 2} opacity={out}>
      <div style={{ position: "relative", maxWidth: room, filter: `drop-shadow(0 ${size * 0.15}px ${size * 0.35}px rgba(0,0,0,0.4))` }}>
        <div style={{
          background: GROUND, borderRadius: size * 0.2, padding: `${pad}px ${pad * 1.3}px`, [side === "left" ? "paddingLeft" : "paddingRight"]: pad * 1.3 + bar,
          clipPath: side === "left" ? `inset(0 ${shut}% 0 0 round ${size * 0.2}px)` : `inset(0 0 0 ${shut}% round ${size * 0.2}px)`,
          position: "relative", overflow: "hidden",
        }}>
          <div style={{ position: "absolute", top: 0, bottom: 0, [side]: 0, width: bar, background: accent }} />
          <div style={{
            display: "flex", flexWrap: "wrap", justifyContent: "center", columnGap: size * 0.24, direction: arabic ? "rtl" : "ltr",
            fontFamily: arabic ? fonts.arabic : fonts.anton, fontWeight: arabic ? 800 : 400, fontSize: size, lineHeight: 1.2, color: "#FFFFFF", textTransform: arabic ? "none" : "uppercase",
          }}>
            {words.map((w, i) => {
              const s = spring({ frame: frame - 1 - i * 2, fps, config: { damping: 15, stiffness: 210, mass: 0.6 } });
              // The last word is what the line lands on.
              return (
                <span key={i} style={{ display: "inline-block", overflow: "hidden" }}>
                  <span style={{ display: "inline-block", transform: `translateY(${(1 - s) * 110}%)`, color: i === words.length - 1 ? accent : "#FFFFFF" }}>{w}</span>
                </span>
              );
            })}
          </div>
          <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: size * 0.07, background: accent, transform: `scaleX(${sweep})`, transformOrigin: side }} />
        </div>
      </div>
    </Placed>
  );
}

/** A text scene over the footage: the planner's figure or key words, or a plain text pop. */
export function TextOverlay({ scene, spec }: { scene: RenderScene; spec: RenderSpec }) {
  if (scene.primitive === "stat_pop" && scene.keywords.length) return <StatPop scene={scene} spec={spec} />;
  if (scene.primitive === "key_phrase" && scene.keywords.length) return <KeyPhrase scene={scene} spec={spec} />;
  return <TextPop scene={scene} spec={spec} />;
}
