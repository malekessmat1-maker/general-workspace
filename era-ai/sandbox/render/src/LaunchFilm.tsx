import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, Easing, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { beatPulse, type Ctx, familyOf, hexA, inOut, lin, outCubic, outExpo, RATIO, sceneColors, Watermark } from "./LaunchKit";
import * as S from "./LaunchScenes";
import * as X from "./LaunchStyles";
import { useScriptFonts } from "./fonts";
import type { LaunchCamera, LaunchScene, LaunchSceneKind, LaunchSpec, LaunchTransition } from "./types";

/**
 * Launch films: a promo drawn entirely from motion templates (kinetic type, product UI, counters, logo builds),
 * timed to the music's beat. Epoch writes the scene list (src/epoch/launch); this draws it. Every frame is a pure
 * function of the frame number, and nothing here uses large CSS blurs (they are what makes Chrome slow): glows are
 * gradients and text shadows, grain is one small noise tile.
 *
 * Several templates adapt shot designs from the HyperFrames blueprints (Apache-2.0, see NOTICE-launch.md),
 * re-implemented here for Remotion.
 */

// ── the stage: background, light, grid, grain, vignette ──────────────────────

const NOISE = `url("data:image/svg+xml;utf8,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.55 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>",
)}")`;

function Stage({ spec, frame, fps, children }: { spec: LaunchSpec; frame: number; fps: number; children: ReactNode }) {
  const { width: w, height: h } = useVideoConfig();
  const c = spec.brand.colors;
  const t = frame / fps;
  const ax = 30 + 18 * Math.sin(t * 0.35), ay = 28 + 14 * Math.cos(t * 0.28);
  const bx = 72 + 16 * Math.cos(t * 0.31), by = 74 + 12 * Math.sin(t * 0.4);
  const glow = spec.look.glow;
  const gridShift = (t * 24) % 80;
  return (
    <AbsoluteFill lang={spec.lang} style={{ backgroundColor: c.bg, overflow: "hidden", direction: spec.dir === "rtl" ? "rtl" : "ltr" }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at ${ax}% ${ay}%, ${hexA(c.accent, 0.34 * glow)} 0%, transparent 46%), radial-gradient(circle at ${bx}% ${by}%, ${hexA(c.accent2, 0.28 * glow)} 0%, transparent 50%)`,
        }}
      />
      {spec.look.grid ? (
        <AbsoluteFill
          style={{
            backgroundImage: `linear-gradient(${hexA(c.fg, 0.05)} 1px, transparent 1px), linear-gradient(90deg, ${hexA(c.fg, 0.05)} 1px, transparent 1px)`,
            backgroundSize: `${Math.round(Math.min(w, h) / 13.5)}px ${Math.round(Math.min(w, h) / 13.5)}px`,
            backgroundPosition: `0 ${gridShift}px`,
          }}
        />
      ) : null}
      {spec.look.grid ? (
        // The grid fades out towards the edges (an overlay is far cheaper for Chrome than a mask).
        <AbsoluteFill style={{ background: `radial-gradient(ellipse at center, transparent 35%, ${c.bg} 80%)` }} />
      ) : null}
      {children}
      {spec.look.grain > 0 ? (
        <AbsoluteFill
          style={{
            backgroundImage: NOISE,
            backgroundPosition: `${(frame * 73) % 220}px ${(frame * 151) % 220}px`,
            opacity: 0.09 * spec.look.grain,
            mixBlendMode: spec.look.theme === "light" ? "multiply" : "overlay",
            pointerEvents: "none",
          }}
        />
      ) : null}
    </AbsoluteFill>
  );
}

// ── entering, camera ──────────────────────────────────────────────────────────

function enterStyle(kind: LaunchTransition | undefined, f: number, fps: number, w: number): { style: CSSProperties; flash: number } {
  switch (kind) {
    case "whip": {
      const x = lin(f, 0, 7, w * 0.45, 0, outExpo);
      const blur = lin(f, 0, 5, 14, 0);
      return { style: { transform: `translateX(${x}px) skewX(${lin(f, 0, 7, -12, 0, outExpo)}deg)`, filter: blur > 0.5 ? `blur(${blur}px)` : undefined }, flash: 0 };
    }
    case "zoom": {
      const s = lin(f, 0, 9, 1.7, 1, outExpo);
      return { style: { transform: `scale(${s})`, opacity: lin(f, 0, 4, 0, 1) }, flash: 0 };
    }
    case "flash":
      return { style: {}, flash: lin(f, 0, 7, 1, 0, outCubic) };
    case "wipe":
      return { style: { clipPath: `inset(0 ${lin(f, 0, 10, 100, 0, outExpo)}% 0 0)` }, flash: 0 };
    case "glitch": {
      const on = f < 7;
      const dx = on ? (((f * 37) % 11) - 5) * (w / 300) : 0;
      return { style: { transform: `translateX(${dx}px)`, filter: on && f % 2 === 0 ? "hue-rotate(90deg) saturate(2)" : undefined }, flash: 0 };
    }
    case "dip":
      return { style: { opacity: lin(f, 0, 9, 0, 1, inOut) }, flash: 0 };
    case "slide_up": {
      const s = spring({ frame: f, fps, config: { damping: 18, stiffness: 160 } });
      return { style: { transform: `translateY(${(1 - s) * 100}%)` }, flash: 0 };
    }
    default:
      return { style: {}, flash: 0 };
  }
}

function cameraStyle(cam: LaunchCamera | undefined, f: number, len: number, w: number): CSSProperties {
  const p = len > 1 ? f / (len - 1) : 0;
  switch (cam) {
    case "push":
      return { transform: `scale(${1 + 0.07 * inOut(p)})` };
    case "pull":
      return { transform: `scale(${1.09 - 0.09 * inOut(p)})` };
    case "pan_left":
      return { transform: `scale(1.06) translateX(${(0.5 - p) * w * 0.04}px)` };
    case "pan_right":
      return { transform: `scale(1.06) translateX(${(p - 0.5) * w * 0.04}px)` };
    case "orbit":
      return { transform: `perspective(1400px) rotateY(${(p - 0.5) * 10}deg) rotateX(${(0.5 - p) * 4}deg) scale(1.04)` };
    case "drift":
      return { transform: `translate(${Math.sin(f / 40) * w * 0.004}px, ${Math.cos(f / 47) * w * 0.004}px) scale(1.02)` };
    default:
      return {};
  }
}

export const LAUNCH_SCENES: Record<LaunchSceneKind, (x: Ctx) => ReactNode> = {
  kinetic_title: S.KineticTitle, word_stack: S.WordStack, type_on: S.TypeOn, split_reveal: S.SplitReveal, glitch_title: S.GlitchTitle, marquee: S.Marquee, spotlight: S.Spotlight,
  big_number: S.BigNumber, stat_counter: S.StatCounter, chart_bars: S.ChartBars, chart_line: S.ChartLine, countdown: S.Countdown,
  feature_card: S.FeatureCard, feature_grid: S.FeatureGrid, checklist: S.Checklist, comparison: S.Comparison, timeline_steps: S.TimelineSteps, problem_cross: S.ProblemCross,
  ui_zoom: S.UiZoom, ui_dashboard: S.UiDashboard, browser_mockup: S.BrowserMockup, phone_mockup: S.PhoneMockup, chat_bubbles: S.ChatBubbles, terminal: S.Terminal,
  logo_build: S.LogoBuild, logo_end: S.LogoEnd, testimonial: S.Testimonial, badge_burst: S.BadgeBurst, cta: S.Cta,
  word_slam: X.WordSlam, hud_status: X.HudStatus, grid_tunnel: X.GridTunnel, strobe_words: X.StrobeWords, token_swap: X.TokenSwap,
  keynote_stage: X.KeynoteStage, glass_slab: X.GlassSlab, statement: X.Statement, bento_grid: X.BentoGrid, two_sizes: X.TwoSizes, availability: X.Availability, one_more_thing: X.OneMoreThing,
  hourglass: X.Hourglass, count_hits: X.CountHits, blackout: X.Blackout,
  serif_statement: X.SerifStatement, value_triptych: X.ValueTriptych,
  editor_timeline: X.EditorTimeline, layers_explode: X.LayersExplode, before_after: X.BeforeAfter, waveform_collapse: X.WaveformCollapse, prompt_generate: X.PromptGenerate,
  logo_lockup: X.LogoLockup, url_endcard: X.UrlEndcard,
};

/** Scenes that show the logo themselves (or hold a full-frame moment) carry no corner logo. */
const NO_WATERMARK = new Set<LaunchSceneKind>(["logo_build", "logo_end", "logo_lockup", "url_endcard", "keynote_stage", "blackout", "one_more_thing", "cta"]);

function SceneView({ spec, scene, startF }: { spec: LaunchSpec; scene: LaunchScene; startF: number }) {
  const frame = useCurrentFrame();
  const { fps, width: w, height: h } = useVideoConfig();
  const len = Math.max(1, Math.round((scene.end - scene.start) * fps));
  const x: Ctx = {
    spec, scene, frame, len, fps, w, h, u: (Math.min(w, h) / 100) * (w > h * 1.2 ? 1.3 : 1), vertical: h > w, pulse: beatPulse(spec, startF + frame, fps),
    family: familyOf(spec.brand.font, spec.lang), ratio: RATIO[spec.brand.font] ?? 0.6, c: sceneColors(spec.brand.colors, scene.bg, spec.look.theme),
  };
  const draw = LAUNCH_SCENES[scene.kind] ?? S.KineticTitle;
  const enter = enterStyle(scene.enter, frame, fps, w);
  // Under 2.39:1 bars everything is drawn a little smaller so nothing sits behind them.
  // (Scenes that paint their own full-frame background keep it edge to edge; their content is small and central.)
  const ownBackground = scene.kind === "blackout" || scene.kind === "one_more_thing" || scene.kind === "strobe_words" || scene.kind === "keynote_stage";
  const boxed = spec.look.letterbox && w > h && !ownBackground ? Math.min(1, (w / 2.39 / h) * 1.04) : 1;
  const lightBg = scene.bg === "light" || (!scene.bg && spec.look.theme === "light");
  const vignette = spec.look.vignette * (lightBg ? 0.25 : 1);
  return (
    <AbsoluteFill style={enter.style}>
      {scene.bg ? <AbsoluteFill style={{ backgroundColor: x.c.bg }} /> : null}
      {vignette > 0 ? <AbsoluteFill style={{ background: `radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,${0.55 * vignette}) 100%)` }} /> : null}
      <AbsoluteFill style={{ ...cameraStyle(scene.camera, frame, len, w), ...(boxed < 1 ? { scale: String(boxed) } : {}) }}>{draw(x)}</AbsoluteFill>
      {scene.start >= 0.5 && !NO_WATERMARK.has(scene.kind) ? <Watermark x={x} /> : null}
      {enter.flash > 0 ? <AbsoluteFill style={{ backgroundColor: "#FFFFFF", opacity: enter.flash }} /> : null}
    </AbsoluteFill>
  );
}

/** 2.39:1 bars for the cinematic styles (only on landscape frames; vertical films keep the full frame). */
function Letterbox() {
  const { width: w, height: h } = useVideoConfig();
  if (h >= w) return null;
  const bar = Math.max(0, (h - w / 2.39) / 2);
  return (
    <>
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: bar, background: "#000" }} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: bar, background: "#000" }} />
    </>
  );
}

/** The whole launch film: the stage, then each scene in its own Sequence. */
export function LaunchFilm({ launch }: { launch: LaunchSpec }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  useScriptFonts(launch.lang); // before any scene reads a font family
  return (
    <Stage spec={launch} frame={frame} fps={fps}>
      {launch.scenes.map((s, i) => {
        const from = Math.round(s.start * fps);
        const dur = Math.max(1, Math.round(s.end * fps) - from);
        return (
          <Sequence key={i} from={from} durationInFrames={dur} name={`${s.kind} ${i}`}>
            <SceneView spec={launch} scene={s} startF={from} />
          </Sequence>
        );
      })}
      {launch.look.letterbox ? <Letterbox /> : null}
    </Stage>
  );
}
