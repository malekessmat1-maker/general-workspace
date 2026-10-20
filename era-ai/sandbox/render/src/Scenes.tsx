import { AbsoluteFill, Easing, Img, interpolate, OffthreadVideo, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { fonts, isArabic } from "./fonts";
import { Icon } from "./Icons";
import type { RenderScene, RenderSpec, TransitionKind } from "./types";

/**
 * Motion scenes. Each runs in its own <Sequence>, so useCurrentFrame() is the frame since it began.
 * Everything is a pure function of the frame: the same spec renders the same video every time.
 *
 *   FullScene  full_motion (or no footage): an animated stage covering the frame; the audio keeps playing
 *   CardScene  hybrid / other: a card over the footage, inside the safe area
 *   TextPop    a quoted word or number slamming in (all styles)
 *   MediaScene real footage, a photo or a brand logo found for the scene, full frame (any style)
 */

const lengthOf = (s: RenderScene, fps: number) => Math.max(1, Math.round((s.end - s.start) * fps));
const STAGE = "#0A0A0F";
/** Relative luminance of a #RRGGBB colour above one half. */
function isLight(hex: string): boolean {
  const n = Number.parseInt(hex.slice(1, 7), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.5;
}

function resolveTransitionKind(scene: RenderScene): TransitionKind | null {
  if (scene.transitionType) return scene.transitionType;
  const d = scene.detail.toLowerCase();
  if (/film[ _-]?burn|light[ _-]?leak/.test(d)) return "film_burn";
  if (/glitch|rgb|chromatic/.test(d)) return "glitch";
  if (/zoom[ _-]?punch|slam[ _-]?zoom/.test(d)) return "zoom_punch";
  if (/dissolve|cross[ _-]?fade/.test(d)) return "dissolve";
  if (/whip|sweep|wipe/.test(d)) return "whip_pan";
  if (scene.transition) return "flash";
  return null;
}

function fallbackKeywords(scene: RenderScene): string[] {
  if (scene.keywords.length > 0) return scene.keywords;
  const cleaned = scene.detail
    .replace(/\[transition:\w+\]/gi, "")
    .replace(/^(?:opening|minimal|simple|clean|animated|section change|big transition|motion graphic|card|lower third|callout|scene)[,:\s-]*/gi, "")
    .trim();
  const words = cleaned.split(/\s+/).filter((w) => /^[A-Za-z0-9$%+✓#@&-]+$/.test(w)).slice(0, 3);
  return words.length ? [words.join(" ")] : [];
}

function TransitionOverlay({ kind, frame, width, height, accent }: { kind: TransitionKind | null; frame: number; width: number; height: number; accent: string }) {
  if (!kind || frame > 16) return null;
  if (kind === "film_burn") {
    const p = interpolate(frame, [0, 5, 15], [0.9, 1, 0], { extrapolateRight: "clamp" });
    const shift = interpolate(frame, [0, 15], [-20, 45], { extrapolateRight: "clamp" });
    return (
      <AbsoluteFill style={{ pointerEvents: "none", opacity: p, mixBlendMode: "screen" }}>
        <AbsoluteFill style={{
          background: `radial-gradient(circle at ${50 + shift}% 45%, rgba(255,190,70,0.95) 0%, rgba(255,94,20,0.82) 38%, rgba(190,20,40,0.45) 68%, rgba(0,0,0,0) 100%)`,
        }} />
        <AbsoluteFill style={{
          background: `linear-gradient(${115 + shift}deg, rgba(255,140,0,0) 15%, rgba(255,210,120,0.75) 48%, rgba(255,60,0,0.6) 65%, rgba(0,0,0,0) 88%)`,
        }} />
      </AbsoluteFill>
    );
  }
  if (kind === "glitch") {
    const p = interpolate(frame, [0, 11], [1, 0], { extrapolateRight: "clamp" });
    const sliceOffset = Math.sin(frame * 4.7) * width * 0.045 * p;
    return (
      <AbsoluteFill style={{ pointerEvents: "none", opacity: p }}>
        <div style={{ position: "absolute", inset: 0, transform: `translateX(${sliceOffset}px)`, background: "rgba(255, 45, 85, 0.24)", mixBlendMode: "screen" }} />
        <div style={{ position: "absolute", inset: 0, transform: `translateX(${-sliceOffset}px)`, background: "rgba(0, 240, 255, 0.24)", mixBlendMode: "screen" }} />
        {[0.18, 0.42, 0.67, 0.81].map((y, idx) => (
          <div
            key={idx}
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: height * y,
              height: height * 0.035,
              transform: `translateX(${(idx % 2 === 0 ? 1 : -1) * sliceOffset * 1.6}px)`,
              background: idx % 2 === 0 ? "#00F0FF88" : "#FF2D5588",
            }}
          />
        ))}
      </AbsoluteFill>
    );
  }
  if (kind === "whip_pan") {
    const p = interpolate(frame, [0, 9], [0.85, 0], { extrapolateRight: "clamp" });
    return (
      <AbsoluteFill style={{
        pointerEvents: "none",
        opacity: p,
        background: `repeating-linear-gradient(90deg, transparent 0px, ${accent}44 40px, rgba(255,255,255,0.5) 80px, transparent 140px)`,
        filter: "blur(12px)",
      }} />
    );
  }
  if (kind === "zoom_punch") {
    const p = interpolate(frame, [0, 10], [0.75, 0], { extrapolateRight: "clamp" });
    const scale = interpolate(frame, [0, 10], [0.7, 1.35], { extrapolateRight: "clamp" });
    return (
      <AbsoluteFill style={{ pointerEvents: "none", opacity: p, alignItems: "center", justifyContent: "center" }}>
        <div style={{
          width: Math.min(width, height) * 0.75,
          height: Math.min(width, height) * 0.75,
          borderRadius: "50%",
          border: `6px solid ${accent}`,
          transform: `scale(${scale})`,
        }} />
      </AbsoluteFill>
    );
  }
  if (kind === "dissolve") {
    const p = interpolate(frame, [0, 14], [0.85, 0], { extrapolateRight: "clamp" });
    return <AbsoluteFill style={{ pointerEvents: "none", backgroundColor: STAGE, opacity: p }} />;
  }
  const flash = interpolate(frame, [0, 7], [0.65, 0], { extrapolateRight: "clamp" });
  return flash > 0 ? <AbsoluteFill style={{ pointerEvents: "none", backgroundColor: "#FFFFFF", opacity: flash }} /> : null;
}

function Keywords({ scene, keywords, size, language, frame, delay }: { scene: RenderScene; keywords?: string[]; size: number; language: string | null; frame: number; delay: number }) {
  const { fps } = useVideoConfig();
  const list = keywords ?? scene.keywords;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: size * 0.25 }}>
      {list.map((k, i) => {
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
  const transKind = resolveTransitionKind(scene);
  const displayKeywords = fallbackKeywords(scene);

  // Entry: a whip/zoom/glitch/burn at a transition, a quick fade otherwise. Exit: a short fade.
  const whip = transKind === "whip_pan" || (scene.transition && !transKind) ? interpolate(frame, [0, 9], [1, 0], { extrapolateRight: "clamp", easing: Easing.out(Easing.exp) }) : 0;
  const punch = transKind === "zoom_punch" ? interpolate(frame, [0, 9], [0.22, 0], { extrapolateRight: "clamp", easing: Easing.out(Easing.back(1.8)) }) : 0;
  const fadeIn = scene.transition || transKind ? 1 : interpolate(frame, [0, 6], [0, 1], { extrapolateRight: "clamp" });
  const fadeOut = interpolate(frame, [len - 4, len], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const barFill = interpolate(frame, [4, Math.min(len - 4, 28)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });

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
  const iconSize = min * (displayKeywords.length ? 0.17 : 0.24);
  const kwSize = min * (displayKeywords.some((k) => k.length > 14) ? 0.085 : 0.12);

  return (
    <AbsoluteFill style={{ opacity: fadeIn * fadeOut, transform: `translateX(${whip * width}px) scale(${camera + punch})`, filter: whip > 0.02 ? `blur(${whip * 18}px)` : undefined }}>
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
        {displayKeywords.length > 0 && <Keywords scene={scene} keywords={displayKeywords} size={kwSize} language={spec.language} frame={frame} delay={scene.icons.length ? 6 : 2} />}
        {/* Clean animated motion-graphic progress pill bar */}
        <div style={{ width: min * 0.36, height: Math.max(6, min * 0.01), borderRadius: 99, background: `${fg}22`, overflow: "hidden", marginTop: min * 0.015 }}>
          <div style={{ width: `${barFill * 100}%`, height: "100%", borderRadius: 99, background: accent }} />
        </div>
      </AbsoluteFill>
      <TransitionOverlay kind={transKind} frame={frame} width={width} height={height} accent={accent} />
    </AbsoluteFill>
  );
}

export function CardScene({ scene, spec }: { scene: RenderScene; spec: RenderSpec }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const displayKeywords = fallbackKeywords(scene);
  if (!displayKeywords.length && !scene.icons.length) return null;
  const len = lengthOf(scene, fps);
  const min = Math.min(width, height);
  const vertical = height > width;
  const inS = spring({ frame, fps, config: { damping: 16, stiffness: 170 } });
  const out = interpolate(frame, [len - 6, len], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.in(Easing.cubic) });
  const x = (1 - inS + out) * -(width * 0.6);
  const { bg, fg, accent } = scene.palette;
  const transKind = resolveTransitionKind(scene);
  const barFill = interpolate(frame, [3, Math.min(len - 3, 24)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  return (
    <>
      <div style={{
        position: "absolute", left: width * spec.safe.left, top: height * spec.safe.top, maxWidth: vertical ? width * 0.72 : width * 0.42,
        transform: `translateX(${x}px)`, background: `${bg}EB`, borderRadius: min * 0.03, borderLeft: `${min * 0.012}px solid ${accent}`,
        padding: min * 0.035, display: "flex", alignItems: "center", gap: min * 0.03, boxShadow: "0 20px 60px rgba(0,0,0,0.35)",
      }}>
        {scene.icons[0] && <Icon name={scene.icons[0]} size={min * 0.09} color={accent} strokeWidth={1.8} />}
        <div style={{ display: "flex", flexDirection: "column", gap: min * 0.012, minWidth: min * 0.18 }}>
          {displayKeywords.map((k) => {
            const arabic = isArabic(k, spec.language);
            return <span key={k} style={{ fontFamily: arabic ? fonts.arabic : fonts.montserrat, fontWeight: 800, fontSize: min * 0.05, color: fg, lineHeight: 1.1, direction: arabic ? "rtl" : "ltr" }}>{k}</span>;
          })}
          <div style={{ width: "100%", height: Math.max(4, min * 0.006), borderRadius: 99, background: `${fg}24`, overflow: "hidden" }}>
            <div style={{ width: `${barFill * 100}%`, height: "100%", borderRadius: 99, background: accent }} />
          </div>
        </div>
      </div>
      <TransitionOverlay kind={transKind} frame={frame} width={width} height={height} accent={accent} />
    </>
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
  const size = min * (text.length <= 6 ? 0.16 : text.length <= 14 ? 0.11 : 0.075);
  return (
    // Just above the captions, not mid-frame where the speaker's face usually is.
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-end", paddingBottom: height * (spec.safe.bottom + 0.16), opacity: out }}>
      <div style={{
        transform: `translate(${shake}px, ${-shake * 0.6}px) scale(${0.4 + 0.6 * s})`, maxWidth: width * (1 - spec.safe.left - spec.safe.right),
        fontFamily: arabic ? fonts.arabic : fonts.anton, fontWeight: arabic ? 800 : 400, fontSize: size, lineHeight: 1, textAlign: "center",
        color: scene.palette.fg === "#111114" ? "#FFFFFF" : scene.palette.fg, textTransform: arabic ? "none" : "uppercase", direction: arabic ? "rtl" : "ltr",
        textShadow: `0 0 0 ${scene.palette.accent}, ${min * 0.008}px ${min * 0.008}px 0 ${scene.palette.accent}, 0 10px 40px rgba(0,0,0,0.5)`,
      }}>{text}</div>
    </AbsoluteFill>
  );
}

/** Real media full frame: footage or a photo with a slow push-in, or a logo on the brand's colour. Quoted words sit on top. */
export function MediaScene({ scene, spec }: { scene: RenderScene; spec: RenderSpec }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const media = scene.media!;
  const len = lengthOf(scene, fps);
  const min = Math.min(width, height);
  const src = media.file ? staticFile(media.file) : media.url;

  const whip = scene.transition ? interpolate(frame, [0, 8], [1, 0], { extrapolateRight: "clamp", easing: Easing.out(Easing.exp) }) : 0;
  const fadeIn = scene.transition ? 1 : interpolate(frame, [0, 4], [0, 1], { extrapolateRight: "clamp" });
  const fadeOut = interpolate(frame, [len - 4, len], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const push = interpolate(frame, [0, len], [1.02, 1.1], { easing: Easing.inOut(Easing.sin) });
  // The brand name is shown by the logo itself, so it isn't repeated as text.
  const words = media.kind === "logo" ? scene.keywords.filter((k) => !scene.want || k.toLowerCase() !== scene.want.query.toLowerCase()) : scene.keywords;
  const textScene: RenderScene = { ...scene, keywords: words, palette: { ...scene.palette, fg: "#FFFFFF" } };

  let body;
  if (media.kind === "logo") {
    const bg = media.color ?? "#111111";
    const mark = isLight(bg) ? "#111111" : "#FFFFFF";
    const s = spring({ frame: frame - 2, fps, config: { damping: 13, stiffness: 170 } });
    const size = min * (words.length ? 0.26 : 0.34);
    body = (
      <AbsoluteFill style={{ backgroundColor: bg, alignItems: "center", justifyContent: "center", flexDirection: "column", gap: min * 0.05 }}>
        <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 45%, ${mark}18 0%, ${mark}00 60%)` }} />
        <div style={{
          width: size, height: size, backgroundColor: mark, opacity: s, transform: `scale(${(0.7 + 0.3 * s) * push})`,
          WebkitMaskImage: `url("${src}")`, maskImage: `url("${src}")`, WebkitMaskSize: "contain", maskSize: "contain",
          WebkitMaskRepeat: "no-repeat", maskRepeat: "no-repeat", WebkitMaskPosition: "center", maskPosition: "center",
        }} />
        {words.length > 0 && <Keywords scene={{ ...textScene, palette: { ...scene.palette, fg: mark, accent: mark } }} size={min * 0.07} language={spec.language} frame={frame} delay={8} />}
      </AbsoluteFill>
    );
  } else {
    const fill = { width: "100%", height: "100%", objectFit: "cover" as const, transform: `scale(${push})` };
    body = (
      <AbsoluteFill style={{ backgroundColor: "#000000" }}>
        {media.kind === "video" ? <OffthreadVideo src={src} muted style={fill} /> : <Img src={src} style={fill} />}
        {/* A soft grade and vignette so stock footage sits with the customer's shots, and words and captions stay readable. */}
        <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.45) 100%), linear-gradient(to bottom, rgba(0,0,0,0) 55%, rgba(0,0,0,0.5) 100%)" }} />
        {words.length > 0 && (
          <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", paddingBottom: height * 0.1 }}>
            <div style={{ filter: "drop-shadow(0 6px 24px rgba(0,0,0,0.6))" }}>
              <Keywords scene={textScene} size={min * (words.some((k) => k.length > 14) ? 0.075 : 0.11)} language={spec.language} frame={frame} delay={3} />
            </div>
          </AbsoluteFill>
        )}
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{ opacity: fadeIn * fadeOut, transform: `translateX(${whip * width}px)`, filter: whip > 0.02 ? `blur(${whip * 16}px)` : undefined }}>
      {body}
    </AbsoluteFill>
  );
}

/** The stage shown between scenes when there is no footage (a full-motion plan rendered without video). */
export function IdleBackdrop() {
  const frame = useCurrentFrame();
  const sx = 50 + 18 * Math.sin(frame / 60);
  return <AbsoluteFill style={{ background: `radial-gradient(circle at ${sx}% 40%, #5B7CFF2A 0%, #0A0A0F 60%)`, backgroundColor: "#0A0A0F" }} />;
}
