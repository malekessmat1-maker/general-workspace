import { AbsoluteFill, Easing, Img, interpolate, OffthreadVideo, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { fonts, isArabic } from "./fonts";
import { Icon } from "./Icons";
import type { CameraMove, MotionPrimitive, RenderScene, RenderSpec, TransitionKind, VfxLook } from "./types";
import { captionTopPx } from "./captionStyle";
import { cardPlace, textPopTop } from "./faceroom";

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

function resolveMotionPrimitive(scene: RenderScene): MotionPrimitive {
  if (scene.primitive) return scene.primitive;
  const d = scene.detail.toLowerCase();
  if (/\[primitive:chart\]|\b(?:chart|graph|bar chart|growth curve|roi|revenue|kpi|metric|percentage|counter|stat)\b/.test(d)) return "chart";
  if (/\[primitive:timeline\]|\b(?:timeline|roadmap|workflow|step 1|step 2|process|pipeline|phase)\b/.test(d)) return "timeline";
  if (/\[primitive:terminal\]|\b(?:terminal|cli|command line|claude code|code block|console|shell)\b/.test(d)) return "terminal";
  if (/\[primitive:ui_card\]|\b(?:3d card|ui card|dashboard|saas|notification|glass card|widget)\b/.test(d)) return "ui_card";
  if (/\[primitive:kinetic_slam\]|\b(?:kinetic slam|kinetic typography|word slam|brutalist|title slam)\b/.test(d)) return "kinetic_slam";
  return "standard";
}

function resolveCameraMove(scene: RenderScene): CameraMove | null {
  if (scene.cameraMove) return scene.cameraMove;
  const d = scene.detail.toLowerCase();
  if (/\[camera:crash_zoom\]|crash[ _-]?zoom/.test(d)) return "crash_zoom";
  if (/\[camera:dolly_in\]|dolly[ _-]?in|slow[ _-]?push/.test(d)) return "dolly_in";
  if (/\[camera:dutch_tilt\]|dutch[ _-]?(?:tilt|angle|roll)/.test(d)) return "dutch_tilt";
  if (/\[camera:handheld\]|handheld|cinema[ _-]?verite|camera[ _-]?shake/.test(d)) return "handheld";
  if (/\[camera:parallax_3d\]|parallax|2\.5d|3d[ _-]?depth/.test(d)) return "parallax_3d";
  if (/\[camera:speed_ramp\]|speed[ _-]?ramp|time[ _-]?remap|velocity/.test(d)) return "speed_ramp";
  return null;
}

function resolveVfxLook(scene: RenderScene): VfxLook | null {
  if (scene.vfx) return scene.vfx;
  const d = scene.detail.toLowerCase();
  if (/\[vfx:halation\]|halation|kodak|film[ _-]?bloom/.test(d)) return "halation";
  if (/\[vfx:chromatic\]|chromatic|rgb[ _-]?split|aberration/.test(d)) return "chromatic";
  if (/\[vfx:anamorphic\]|anamorphic|lens[ _-]?flare/.test(d)) return "anamorphic";
  if (/\[vfx:crt_vhs\]|crt|vhs|scanline|retro[ _-]?tape/.test(d)) return "crt_vhs";
  return null;
}

function fallbackKeywords(scene: RenderScene): string[] {
  if (scene.keywords.length > 0) return scene.keywords;
  const cleaned = scene.detail
    .replace(/\[(?:transition|primitive|camera|vfx):\w+\]/gi, "")
    .replace(/^(?:opening|minimal|simple|clean|animated|section change|big transition|motion graphic|card|lower third|callout|scene)[,:\s-]*/gi, "")
    .trim();
  const words = cleaned.split(/\s+/).filter((w) => /^[A-Za-z0-9$%+✓#@&-]+$/.test(w)).slice(0, 3);
  return words.length ? [words.join(" ")] : [];
}

/** Higgsfield Cinema Camera Rig transform calculator. */
function computeCameraRig(frame: number, fps: number, len: number, move: CameraMove | null, width: number, height: number): { transform: string; filter?: string } {
  if (!move) return { transform: "" };
  const min = Math.min(width, height);
  if (move === "crash_zoom") {
    const s = spring({ frame, fps, config: { damping: 11, stiffness: 220, mass: 0.65 } });
    const scale = interpolate(s, [0, 1], [1.48, 1.04]);
    const blur = interpolate(frame, [0, 8], [10, 0], { extrapolateRight: "clamp" });
    return {
      transform: `scale(${scale.toFixed(4)})`,
      filter: blur > 0.4 ? `blur(${blur.toFixed(1)}px)` : undefined,
    };
  }
  if (move === "dolly_in") {
    const scale = interpolate(frame, [0, len], [1.0, 1.18], { extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) });
    const ty = interpolate(frame, [0, len], [min * 0.015, -min * 0.015], { extrapolateRight: "clamp" });
    return { transform: `scale(${scale.toFixed(4)}) translateY(${ty.toFixed(1)}px)` };
  }
  if (move === "dutch_tilt") {
    const s = spring({ frame, fps, config: { damping: 13, stiffness: 140 } });
    const deg = interpolate(s, [0, 1], [-6.5, -2.2]) + Math.sin(frame / 22) * 0.8;
    return { transform: `rotate(${deg.toFixed(2)}deg) scale(1.06)` };
  }
  if (move === "handheld") {
    const dx = (Math.sin(frame * 0.37) * 0.6 + Math.cos(frame * 0.83) * 0.4) * min * 0.012;
    const dy = (Math.cos(frame * 0.41) * 0.6 + Math.sin(frame * 0.79) * 0.4) * min * 0.012;
    const rot = Math.sin(frame * 0.29) * 0.85;
    return { transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) rotate(${rot.toFixed(2)}deg) scale(1.04)` };
  }
  if (move === "parallax_3d") {
    const ry = interpolate(frame, [0, len], [-8, 8], { extrapolateRight: "clamp" });
    const rx = interpolate(frame, [0, len], [4, -3], { extrapolateRight: "clamp" });
    return { transform: `perspective(1100px) rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg) scale(1.05)` };
  }
  if (move === "speed_ramp") {
    const entry = interpolate(frame, [0, 7], [1.32, 1.0], { extrapolateRight: "clamp", easing: Easing.out(Easing.exp) });
    const exit = interpolate(frame, [Math.max(8, len - 7), len], [0, 0.28], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.in(Easing.exp) });
    const blur = frame < 6 ? (6 - frame) * 1.8 : frame > len - 6 ? (frame - (len - 6)) * 1.8 : 0;
    return {
      transform: `scale(${(entry + exit).toFixed(4)})`,
      filter: blur > 0.5 ? `blur(${blur.toFixed(1)}px)` : undefined,
    };
  }
  return { transform: "" };
}

/** VIVI Optical VFX Overlay (Halation, Chromatic Dispersion, Anamorphic Flare, CRT/VHS). */
function VfxOverlay({ look, frame, width, height, accent }: { look: VfxLook | null; frame: number; width: number; height: number; accent: string }) {
  if (!look) return null;
  if (look === "halation") {
    const pulse = 0.65 + 0.2 * Math.sin(frame / 10);
    return (
      <AbsoluteFill style={{ pointerEvents: "none", mixBlendMode: "screen", opacity: pulse }}>
        <AbsoluteFill style={{
          // No blur: an 18 px blur of this smooth, frame-wide gradient changes nothing visible (55-65 dB PSNR on test
          // frames) and was a full-frame filter pass on every frame of a halation scene (those frames now draw ~32% faster).
          background: "radial-gradient(circle at 50% 42%, rgba(255, 92, 40, 0.28) 0%, rgba(255, 38, 0, 0.14) 45%, rgba(0,0,0,0) 75%)",
        }} />
        <AbsoluteFill style={{
          boxShadow: "inset 0 0 110px rgba(255, 70, 20, 0.32)",
        }} />
      </AbsoluteFill>
    );
  }
  if (look === "chromatic") {
    const shift = Math.max(3, width * 0.004) + Math.sin(frame * 0.45) * 3;
    return (
      <AbsoluteFill style={{ pointerEvents: "none", mixBlendMode: "screen" }}>
        <div style={{ position: "absolute", inset: 0, transform: `translateX(${shift}px)`, boxShadow: "inset 0 0 60px rgba(255, 0, 85, 0.38)" }} />
        <div style={{ position: "absolute", inset: 0, transform: `translateX(${-shift}px)`, boxShadow: "inset 0 0 60px rgba(0, 240, 255, 0.38)" }} />
      </AbsoluteFill>
    );
  }
  if (look === "anamorphic") {
    const flareX = interpolate(Math.sin(frame / 24), [-1, 1], [32, 68]);
    return (
      <AbsoluteFill style={{ pointerEvents: "none", mixBlendMode: "screen" }}>
        <div style={{
          position: "absolute",
          left: "-10%",
          right: "-10%",
          top: `${height * 0.43}px`,
          height: Math.max(6, height * 0.012),
          background: `linear-gradient(90deg, transparent 0%, rgba(0, 210, 255, 0.45) ${flareX - 18}%, rgba(255, 255, 255, 0.92) ${flareX}%, rgba(0, 210, 255, 0.45) ${flareX + 18}%, transparent 100%)`,
          filter: "blur(3px)",
          boxShadow: `0 0 38px 8px ${accent}`,
        }} />
        <AbsoluteFill style={{
          background: "radial-gradient(ellipse at 50% 50%, transparent 55%, rgba(4, 8, 22, 0.55) 100%)",
        }} />
      </AbsoluteFill>
    );
  }
  if (look === "crt_vhs") {
    const barY = ((frame * 7) % height);
    return (
      <AbsoluteFill style={{ pointerEvents: "none" }}>
        <AbsoluteFill style={{
          background: "repeating-linear-gradient(0deg, rgba(0,0,0,0.26) 0px, rgba(0,0,0,0.26) 2px, transparent 2px, transparent 5px)",
        }} />
        <div style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: barY,
          height: Math.max(12, height * 0.025),
          background: "rgba(255,255,255,0.08)",
          filter: "blur(2px)",
        }} />
      </AbsoluteFill>
    );
  }
  return null;
}

/** Era Motion Procedural Graphics Primitives (Chart, Timeline, 3D UI Card, VIVI Terminal, Kinetic Slam). */
function EraMotionPrimitiveStage({
  primitive,
  scene,
  keywords,
  frame,
  fps,
  width,
  height,
  language,
}: {
  primitive: MotionPrimitive;
  scene: RenderScene;
  keywords: string[];
  frame: number;
  fps: number;
  width: number;
  height: number;
  language: string | null;
}) {
  const min = Math.min(width, height);
  const { fg, accent } = scene.palette;
  const headline = keywords[0] ?? "ERA STUDIO";
  const subline = keywords[1] ?? "REALTIME ENGINE";
  const third = keywords[2] ?? "+240% VELOCITY";

  if (primitive === "chart") {
    const bars = [0.38, 0.54, 0.48, 0.76, 0.96];
    const cardIn = spring({ frame, fps, config: { damping: 14, stiffness: 160 } });
    return (
      <div style={{
        width: min * 0.78,
        padding: min * 0.05,
        borderRadius: min * 0.038,
        background: "rgba(14, 16, 26, 0.88)",
        border: `2px solid ${accent}55`,
        boxShadow: `0 30px 90px rgba(0,0,0,0.65), 0 0 50px ${accent}25`,
        transform: `translateY(${(1 - cardIn) * 40}px) scale(${0.9 + 0.1 * cardIn})`,
        display: "flex",
        flexDirection: "column",
        gap: min * 0.032,
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <div>
            <div style={{ fontFamily: fonts.montserrat, fontSize: min * 0.024, fontWeight: 700, color: `${fg}99`, letterSpacing: "0.12em", textTransform: "uppercase" }}>
              {subline}
            </div>
            <div style={{ fontFamily: isArabic(headline, language) ? fonts.arabic : fonts.anton, fontSize: min * 0.085, color: fg, lineHeight: 1.05, marginTop: min * 0.008 }}>
              {headline}
            </div>
          </div>
          <div style={{
            padding: `${min * 0.012}px ${min * 0.026}px`,
            borderRadius: 99,
            background: `${accent}26`,
            border: `1.5px solid ${accent}`,
            fontFamily: fonts.montserrat,
            fontWeight: 800,
            fontSize: min * 0.028,
            color: accent,
          }}>
            ▲ {third}
          </div>
        </div>
        <div style={{
          height: min * 0.34,
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: min * 0.025,
          paddingTop: min * 0.03,
          borderBottom: `2px solid ${fg}22`,
        }}>
          {bars.map((target, idx) => {
            const bSpring = spring({ frame: frame - 4 - idx * 3, fps, config: { damping: 12, stiffness: 150 } });
            const hPct = Math.max(8, target * bSpring * 100);
            const isPeak = idx === bars.length - 1;
            return (
              <div key={idx} style={{ flex: 1, height: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end", alignItems: "center", gap: min * 0.012 }}>
                <div style={{
                  width: "100%",
                  height: `${hPct}%`,
                  borderRadius: `${min * 0.016}px ${min * 0.016}px 4px 4px`,
                  background: isPeak ? `linear-gradient(180deg, ${accent} 0%, ${accent}88 100%)` : `${fg}28`,
                  boxShadow: isPeak ? `0 0 28px ${accent}88` : undefined,
                }} />
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (primitive === "timeline") {
    const steps = keywords.length >= 2 ? keywords : [headline, subline, third];
    const progressBeam = interpolate(frame, [4, 26], [0, 100], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
    return (
      <div style={{
        width: min * 0.8,
        display: "flex",
        flexDirection: "column",
        gap: min * 0.035,
        padding: min * 0.045,
        borderRadius: min * 0.036,
        background: "rgba(12, 14, 22, 0.88)",
        border: `1.5px solid ${accent}44`,
        boxShadow: "0 24px 80px rgba(0,0,0,0.6)",
      }}>
        <div style={{ width: "100%", height: Math.max(6, min * 0.01), background: `${fg}1F`, borderRadius: 99, overflow: "hidden" }}>
          <div style={{ width: `${progressBeam}%`, height: "100%", background: accent, boxShadow: `0 0 18px ${accent}` }} />
        </div>
        {steps.map((label, idx) => {
          const s = spring({ frame: frame - idx * 6, fps, config: { damping: 13, stiffness: 170 } });
          return (
            <div key={idx} style={{
              display: "flex",
              alignItems: "center",
              gap: min * 0.03,
              opacity: s,
              transform: `translateX(${(1 - s) * -35}px)`,
              padding: `${min * 0.024}px ${min * 0.03}px`,
              borderRadius: min * 0.024,
              background: idx === 0 ? `${accent}22` : "rgba(255,255,255,0.04)",
              border: `1.5px solid ${idx === 0 ? accent : "rgba(255,255,255,0.1)"}`,
            }}>
              <div style={{
                width: min * 0.065,
                height: min * 0.065,
                borderRadius: "50%",
                background: accent,
                color: "#0A0A0F",
                fontFamily: fonts.montserrat,
                fontWeight: 900,
                fontSize: min * 0.028,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}>
                0{idx + 1}
              </div>
              <div style={{
                fontFamily: isArabic(label, language) ? fonts.arabic : fonts.montserrat,
                fontWeight: 800,
                fontSize: min * 0.044,
                color: fg,
                textTransform: "uppercase",
              }}>
                {label}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  if (primitive === "terminal") {
    const typedChars = Math.floor(interpolate(frame, [2, 24], [0, headline.length + subline.length + 14], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
    const cmdText = `$ era-agent --orchestrate "${headline}"`.slice(0, Math.min(typedChars, 14 + headline.length + 16));
    const s = spring({ frame, fps, config: { damping: 15, stiffness: 170 } });
    return (
      <div style={{
        width: min * 0.82,
        borderRadius: min * 0.03,
        background: "#090B10",
        border: `1.5px solid ${accent}66`,
        boxShadow: `0 30px 90px rgba(0,0,0,0.75), 0 0 40px ${accent}22`,
        overflow: "hidden",
        transform: `scale(${0.88 + 0.12 * s})`,
      }}>
        <div style={{
          padding: `${min * 0.02}px ${min * 0.03}px`,
          background: "#121621",
          borderBottom: "1px solid rgba(255,255,255,0.08)",
          display: "flex",
          alignItems: "center",
          gap: min * 0.014,
        }}>
          <div style={{ width: min * 0.018, height: min * 0.018, borderRadius: "50%", background: "#FF5F56" }} />
          <div style={{ width: min * 0.018, height: min * 0.018, borderRadius: "50%", background: "#FFBD2E" }} />
          <div style={{ width: min * 0.018, height: min * 0.018, borderRadius: "50%", background: "#27C93F" }} />
          <span style={{ marginLeft: min * 0.015, fontFamily: "monospace", fontSize: min * 0.022, color: "rgba(255,255,255,0.55)" }}>
            vivi-terminal · era-orchestrator
          </span>
        </div>
        <div style={{ padding: min * 0.04, fontFamily: "monospace", display: "flex", flexDirection: "column", gap: min * 0.02 }}>
          <div style={{ fontSize: min * 0.032, color: "#E2E8F0", fontWeight: 700 }}>
            {cmdText}
            <span style={{ opacity: frame % 12 < 6 ? 1 : 0, color: accent }}>▋</span>
          </div>
          {frame > 10 && (
            <div style={{ fontSize: min * 0.026, color: "#34D399" }}>
              ✓ [Era Motion Engine] Compiled procedural vector scene ({subline})
            </div>
          )}
          {frame > 16 && (
            <div style={{ fontSize: min * 0.026, color: accent }}>
              ✓ [VIVI Cinema Rig] Applied cinema camera rig & optical grade ({third})
            </div>
          )}
        </div>
      </div>
    );
  }

  if (primitive === "ui_card") {
    const s = spring({ frame, fps, config: { damping: 12, stiffness: 160 } });
    const tiltY = interpolate(frame, [0, 45], [-10, 8], { extrapolateRight: "clamp" });
    return (
      <div style={{
        width: min * 0.78,
        padding: min * 0.05,
        borderRadius: min * 0.04,
        background: "linear-gradient(135deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.03) 100%)",
        border: `1.5px solid ${accent}88`,
        boxShadow: `0 35px 95px rgba(0,0,0,0.65), 0 0 45px ${accent}33`,
        transform: `perspective(900px) rotateY(${tiltY}deg) rotateX(6deg) scale(${0.85 + 0.15 * s})`,
        display: "flex",
        flexDirection: "column",
        gap: min * 0.028,
      }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{
            padding: `${min * 0.01}px ${min * 0.024}px`,
            borderRadius: 99,
            background: `${accent}33`,
            color: accent,
            fontFamily: fonts.montserrat,
            fontWeight: 800,
            fontSize: min * 0.022,
            letterSpacing: "0.1em",
          }}>
            ● LIVE METRIC
          </span>
          {scene.icons[0] && <Icon name={scene.icons[0]} size={min * 0.06} color={accent} />}
        </div>
        <div style={{
          fontFamily: isArabic(headline, language) ? fonts.arabic : fonts.anton,
          fontSize: min * 0.09,
          color: fg,
          lineHeight: 1.02,
          textTransform: "uppercase",
        }}>
          {headline}
        </div>
        {keywords.slice(1).map((k, idx) => (
          <div key={idx} style={{ fontFamily: fonts.montserrat, fontWeight: 700, fontSize: min * 0.036, color: `${fg}CC` }}>
            {k}
          </div>
        ))}
      </div>
    );
  }

  if (primitive === "kinetic_slam") {
    const words = (keywords.length ? keywords.join(" ") : headline).split(/\s+/).slice(0, 5);
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: min * 0.012 }}>
        {words.map((w, idx) => {
          const s = spring({ frame: frame - idx * 3, fps, config: { damping: 9, stiffness: 260, mass: 0.6 } });
          return (
            <div key={idx} style={{
              fontFamily: isArabic(w, language) ? fonts.arabic : fonts.anton,
              fontSize: min * 0.145,
              lineHeight: 0.92,
              color: idx % 2 === 0 ? fg : accent,
              textTransform: "uppercase",
              transform: `scale(${0.3 + 0.7 * s})`,
              opacity: s,
              textShadow: `0 12px 38px rgba(0,0,0,0.65), ${min * 0.008}px ${min * 0.008}px 0 ${idx % 2 === 0 ? accent : "#000000"}`,
            }}>
              {w}
            </div>
          );
        })}
      </div>
    );
  }

  return null;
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
  const primitive = resolveMotionPrimitive(scene);
  const camMove = resolveCameraMove(scene);
  const vfxLook = resolveVfxLook(scene);
  const displayKeywords = fallbackKeywords(scene);
  const rig = computeCameraRig(frame, fps, len, camMove, width, height);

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
  const combinedFilter = [whip > 0.02 ? `blur(${whip * 18}px)` : null, rig.filter].filter(Boolean).join(" ") || undefined;

  return (
    <AbsoluteFill style={{ opacity: fadeIn * fadeOut, transform: `translateX(${whip * width}px) scale(${camera + punch}) ${rig.transform}`.trim(), filter: combinedFilter }}>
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
        {primitive !== "standard" ? (
          <EraMotionPrimitiveStage
            primitive={primitive}
            scene={scene}
            keywords={displayKeywords}
            frame={frame}
            fps={fps}
            width={width}
            height={height}
            language={spec.language}
          />
        ) : (
          <>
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
          </>
        )}
      </AbsoluteFill>
      <VfxOverlay look={vfxLook} frame={frame} width={width} height={height} accent={accent} />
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
  const vfxLook = resolveVfxLook(scene);
  const barFill = interpolate(frame, [3, Math.min(len - 3, 24)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  // With a face track (spec.avoidFaces): the other side, or lower, when the card would cover a face. Its size is an
  // estimate from its contents (padding, icon or keyword lines, the bar), never below the captions' top.
  const cardW = vertical ? width * 0.72 : width * 0.42;
  const cardH = min * (0.07 + Math.max(scene.icons.length ? 0.09 : 0, displayKeywords.length * 0.055) + 0.02);
  const place = spec.faces ? cardPlace(spec, scene.start, scene.end, width, height, cardW, cardH, height - Math.max(height * spec.safe.bottom, captionTopPx(spec, scene.start, scene.end, width, height, fonts)) - cardH - min * 0.02) : null;
  return (
    <>
      <div style={{
        position: "absolute", left: place?.left ?? width * spec.safe.left, top: place?.top ?? height * spec.safe.top, maxWidth: cardW,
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
      <VfxOverlay look={vfxLook} frame={frame} width={width} height={height} accent={accent} />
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
  // With clearCaptions, never lower than the top of the tallest caption shown with it, plus a small gap.
  const lift = spec.clearCaptions ? captionTopPx(spec, scene.start, scene.end, width, height, fonts) + min * 0.03 : 0;
  const padBottom = Math.max(height * (spec.safe.bottom + 0.16), lift);
  // With a face track (spec.avoidFaces): moved to the nearest place that covers no face, never lower than the captions.
  const maxW = width * (1 - spec.safe.left - spec.safe.right);
  const lines = Math.max(1, Math.ceil((text.length * size * (arabic ? 0.5 : 0.45)) / maxW));
  const top = spec.faces ? textPopTop(spec, scene.start, scene.end, width, height, padBottom, lines * size * 1.05, Math.max(height * spec.safe.bottom, captionTopPx(spec, scene.start, scene.end, width, height, fonts) + min * 0.03)) : null;
  return (
    // Just above the captions, not mid-frame where the speaker's face usually is.
    <AbsoluteFill style={{ alignItems: "center", ...(top === null ? { justifyContent: "flex-end", paddingBottom: padBottom } : { justifyContent: "flex-start", paddingTop: top }), opacity: out }}>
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
  const transKind = resolveTransitionKind(scene);
  const camMove = resolveCameraMove(scene);
  const vfxLook = resolveVfxLook(scene);
  const rig = computeCameraRig(frame, fps, len, camMove, width, height);

  const whip = scene.transition ? interpolate(frame, [0, 8], [1, 0], { extrapolateRight: "clamp", easing: Easing.out(Easing.exp) }) : 0;
  const fadeIn = scene.transition ? 1 : interpolate(frame, [0, 4], [0, 1], { extrapolateRight: "clamp" });
  const fadeOut = interpolate(frame, [len - 4, len], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const push = interpolate(frame, [0, len], [1.02, 1.1], { easing: Easing.inOut(Easing.sin) });
  // The brand name is shown by the logo itself, so it isn't repeated as text.
  const rawKeywords = scene.keywords ?? [];
  const words = media.kind === "logo" ? rawKeywords.filter((k) => !scene.want || k.toLowerCase() !== scene.want.query.toLowerCase()) : rawKeywords;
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
    const fill = { width: "100%", height: "100%", objectFit: "cover" as const, transform: `scale(${push}) ${rig.transform}`.trim() };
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
  const combinedFilter = [whip > 0.02 ? `blur(${whip * 16}px)` : null, rig.filter].filter(Boolean).join(" ") || undefined;
  return (
    <AbsoluteFill style={{ opacity: fadeIn * fadeOut, transform: `translateX(${whip * width}px)`, filter: combinedFilter }}>
      {body}
      <VfxOverlay look={vfxLook} frame={frame} width={width} height={height} accent={scene.palette.accent} />
      <TransitionOverlay kind={transKind} frame={frame} width={width} height={height} accent={scene.palette.accent} />
    </AbsoluteFill>
  );
}

/** The stage shown between scenes when there is no footage (a full-motion plan rendered without video). */
export function IdleBackdrop() {
  const frame = useCurrentFrame();
  const sx = 50 + 18 * Math.sin(frame / 60);
  return <AbsoluteFill style={{ background: `radial-gradient(circle at ${sx}% 40%, #5B7CFF2A 0%, #0A0A0F 60%)`, backgroundColor: "#0A0A0F" }} />;
}
