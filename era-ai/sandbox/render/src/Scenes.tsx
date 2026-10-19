import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { fonts, isArabic } from "./fonts";
import { Icon } from "./Icons";
import type { RenderScene, RenderSpec } from "./types";

/**
 * Motion scenes. Each runs in its own <Sequence>, so useCurrentFrame() is the frame since it began.
 * Everything is a pure function of the frame: the same spec renders the same video every time.
 *
 *   FullScene  full_motion (or no footage): an animated stage covering the frame; the audio keeps playing
 *   CardScene  hybrid / other: a card over the footage, inside the safe area
 *   TextPop    a quoted word or number slamming in (all styles)
 */

const lengthOf = (s: RenderScene, fps: number) => Math.max(1, Math.round((s.end - s.start) * fps));
const STAGE = "#0A0A0F";
/** Relative luminance of a #RRGGBB colour above one half. */
function isLight(hex: string): boolean {
  const n = Number.parseInt(hex.slice(1, 7), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.5;
}

function Keywords({ scene, size, language, frame, delay }: { scene: RenderScene; size: number; language: string | null; frame: number; delay: number }) {
  const { fps } = useVideoConfig();
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: size * 0.25 }}>
      {scene.keywords.map((k, i) => {
        const arabic = isArabic(k, language);
        const s = spring({ frame: frame - delay - i * 6, fps, config: { damping: 14, stiffness: 180 } });
        const underline = interpolate(frame - delay - i * 6, [6, 20], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
        return (
          <div key={k} style={{ position: "relative", opacity: s, transform: `translateY(${(1 - s) * size * 0.5}px) scale(${0.85 + 0.15 * s})` }}>
            <span style={{
              fontFamily: arabic ? fonts.arabic : fonts.anton, fontWeight: arabic ? 800 : 400, fontSize: size, lineHeight: 1.05,
              color: scene.palette.fg, textTransform: arabic ? "none" : "uppercase", letterSpacing: "0.01em", textAlign: "center", display: "block",
              direction: arabic ? "rtl" : "ltr",
            }}>{k}</span>
            <div style={{ height: Math.max(4, size * 0.06), marginTop: size * 0.08, background: scene.palette.accent, width: `${underline * 100}%`, borderRadius: 99 }} />
          </div>
        );
      })}
    </div>
  );
}

export function FullScene({ scene, spec, camera }: { scene: RenderScene; spec: RenderSpec; camera: number }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const len = lengthOf(scene, fps);
  const min = Math.min(width, height);
  const { bg, fg, accent } = scene.palette;
  const light = isLight(bg);

  // Entry: a whip with a flash at a section change, a quick fade otherwise. Exit: a short fade.
  const whip = scene.transition ? interpolate(frame, [0, 9], [1, 0], { extrapolateRight: "clamp", easing: Easing.out(Easing.exp) }) : 0;
  const flash = scene.transition ? interpolate(frame, [0, 7], [0.65, 0], { extrapolateRight: "clamp" }) : 0;
  const fadeIn = scene.transition ? 1 : interpolate(frame, [0, 6], [0, 1], { extrapolateRight: "clamp" });
  const fadeOut = interpolate(frame, [len - 4, len], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  // A slow drifting spotlight and two accent rings: the stage never sits still.
  const sx = 50 + 14 * Math.sin(frame / 38);
  const sy = 42 + 8 * Math.cos(frame / 51);
  const ring = (i: number) => {
    const r = min * (0.32 + 0.12 * i) * (1 + 0.04 * Math.sin((frame + i * 20) / 18));
    return (
      <div key={i} style={{
        position: "absolute", left: width / 2 - r, top: height * 0.44 - r, width: r * 2, height: r * 2, borderRadius: "50%",
        border: `${Math.max(2, min * 0.004)}px solid ${accent}`, opacity: 0.18 - i * 0.06, transform: `rotate(${frame * (i ? -0.6 : 0.4)}deg)`,
      }} />
    );
  };
  const iconSize = min * (scene.keywords.length ? 0.17 : 0.24);
  const kwSize = min * (scene.keywords.some((k) => k.length > 14) ? 0.085 : 0.12);

  return (
    <AbsoluteFill style={{ opacity: fadeIn * fadeOut, transform: `translateX(${whip * width}px) scale(${camera})`, filter: whip > 0.02 ? `blur(${whip * 18}px)` : undefined }}>
      {/* An opaque stage: full-motion scenes cover the footage (its audio keeps playing). */}
      <AbsoluteFill style={{ backgroundColor: light ? STAGE : bg }} />
      <AbsoluteFill style={{ backgroundImage: `radial-gradient(circle at ${sx}% ${sy}%, ${accent}33 0%, ${accent}00 55%)` }} />
      {light && (
        // A light scene ("a clean white screen") is a lit panel on a dark stage, so white captions stay readable below it.
        <div style={{
          position: "absolute", left: width * 0.16, right: width * 0.16, top: height * spec.safe.top, bottom: height * (spec.safe.bottom + 0.1),
          backgroundColor: bg, borderRadius: min * 0.03, boxShadow: `0 30px 90px ${accent}40`,
        }} />
      )}
      {ring(0)}
      {ring(1)}
      <AbsoluteFill style={{
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: min * 0.05,
        padding: `${height * spec.safe.top}px ${width * spec.safe.right}px ${height * (spec.safe.bottom + 0.08)}px ${width * spec.safe.left}px`,
      }}>
        {scene.icons.length > 0 && (
          <div style={{ display: "flex", gap: iconSize * 0.35 }}>
            {scene.icons.map((icon, i) => {
              const s = spring({ frame: frame - 2 - i * 4, fps, config: { damping: 11, stiffness: 160 } });
              const bob = Math.sin((frame + i * 13) / 14) * min * 0.006;
              return <div key={icon} style={{ opacity: s, transform: `translateY(${bob}px) scale(${0.5 + 0.5 * s})` }}><Icon name={icon} size={iconSize} color={i === 0 ? accent : fg} /></div>;
            })}
          </div>
        )}
        {scene.keywords.length > 0 && <Keywords scene={scene} size={kwSize} language={spec.language} frame={frame} delay={scene.icons.length ? 6 : 2} />}
      </AbsoluteFill>
      {flash > 0 && <AbsoluteFill style={{ backgroundColor: "#FFFFFF", opacity: flash }} />}
    </AbsoluteFill>
  );
}

export function CardScene({ scene, spec }: { scene: RenderScene; spec: RenderSpec }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  if (!scene.keywords.length && !scene.icons.length) return null; // nothing quotable to show
  const len = lengthOf(scene, fps);
  const min = Math.min(width, height);
  const vertical = height > width;
  const inS = spring({ frame, fps, config: { damping: 16, stiffness: 170 } });
  const out = interpolate(frame, [len - 6, len], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.in(Easing.cubic) });
  const x = (1 - inS + out) * -(width * 0.6);
  const { bg, fg, accent } = scene.palette;
  return (
    <div style={{
      position: "absolute", left: width * spec.safe.left, top: height * spec.safe.top, maxWidth: vertical ? width * 0.72 : width * 0.38,
      transform: `translateX(${x}px)`, background: `${bg}EB`, borderRadius: min * 0.03, borderLeft: `${min * 0.012}px solid ${accent}`,
      padding: min * 0.035, display: "flex", alignItems: "center", gap: min * 0.03, boxShadow: "0 20px 60px rgba(0,0,0,0.35)",
    }}>
      {scene.icons[0] && <Icon name={scene.icons[0]} size={min * 0.09} color={accent} strokeWidth={1.8} />}
      <div style={{ display: "flex", flexDirection: "column", gap: min * 0.01 }}>
        {scene.keywords.map((k) => {
          const arabic = isArabic(k, spec.language);
          return <span key={k} style={{ fontFamily: arabic ? fonts.arabic : fonts.montserrat, fontWeight: 800, fontSize: min * 0.05, color: fg, lineHeight: 1.1, direction: arabic ? "rtl" : "ltr" }}>{k}</span>;
        })}
      </div>
    </div>
  );
}

export function TextPop({ scene, spec }: { scene: RenderScene; spec: RenderSpec }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const len = lengthOf(scene, fps);
  const min = Math.min(width, height);
  const text = scene.keywords.join(" ");
  const arabic = isArabic(text, spec.language);
  const s = spring({ frame, fps, config: { damping: 9, stiffness: 240, mass: 0.7 } });
  const shake = /shake|slam/i.test(scene.detail) ? Math.sin(frame * 2.3) * min * 0.012 * interpolate(frame, [0, 10], [1, 0], { extrapolateRight: "clamp" }) : 0;
  const out = interpolate(frame, [len - 4, len], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const size = min * (text.length <= 6 ? 0.22 : text.length <= 14 ? 0.13 : 0.085);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", paddingBottom: height * 0.12, opacity: out }}>
      <div style={{
        transform: `translate(${shake}px, ${-shake * 0.6}px) scale(${0.4 + 0.6 * s})`, maxWidth: width * (1 - spec.safe.left - spec.safe.right),
        fontFamily: arabic ? fonts.arabic : fonts.anton, fontWeight: arabic ? 800 : 400, fontSize: size, lineHeight: 1, textAlign: "center",
        color: scene.palette.fg === "#111114" ? "#FFFFFF" : scene.palette.fg, textTransform: arabic ? "none" : "uppercase", direction: arabic ? "rtl" : "ltr",
        textShadow: `0 0 0 ${scene.palette.accent}, ${min * 0.008}px ${min * 0.008}px 0 ${scene.palette.accent}, 0 10px 40px rgba(0,0,0,0.5)`,
      }}>{text}</div>
    </AbsoluteFill>
  );
}

/** The stage shown between scenes when there is no footage (a full-motion plan rendered without video). */
export function IdleBackdrop() {
  const frame = useCurrentFrame();
  const sx = 50 + 18 * Math.sin(frame / 60);
  return <AbsoluteFill style={{ background: `radial-gradient(circle at ${sx}% 40%, #5B7CFF2A 0%, #0A0A0F 60%)`, backgroundColor: "#0A0A0F" }} />;
}
