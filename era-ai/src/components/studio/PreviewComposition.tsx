import { AbsoluteFill, Audio, Easing, interpolate, Sequence, useCurrentFrame, useVideoConfig, Video } from "remotion";
import { CaptionView } from "../../../sandbox/render/src/Captions";
import { CardScene, FullScene, IdleBackdrop, MediaScene } from "../../../sandbox/render/src/Scenes";
import { TextOverlay } from "../../../sandbox/render/src/Pops";
import { KitScene } from "../../../sandbox/render/src/kit/KitScene";
import { CutTransitions } from "../../../sandbox/render/src/Transitions";
import type { RenderSpec } from "../../../sandbox/render/src/types";

/**
 * The chat's live preview of a plan: the renderer's own composition (sandbox/render/src/Main.tsx) with one change.
 * The renderer gets footage ffmpeg already cut; here each cut plays straight from the uploaded file at its source
 * times, with its punch-in. Scenes, motion graphics, B-roll, AI images and captions are the renderer's own
 * components, so what plays here is what the export draws.
 */
export type PreviewProps = {
  spec: RenderSpec;
  /** The footage (a URL the browser can play), or null for edits without footage (AI-generated, motion only). */
  footage: string | null;
};

const f = (seconds: number, fps: number) => Math.round(seconds * fps);

/** The browser's approximation of the renderer's colour looks (render.mjs LOOKS). */
export function lookFilter(look: string | undefined): string | undefined {
  switch (look) {
    case "vivid": return "contrast(1.1) saturate(1.35)";
    case "warm": return "sepia(0.18) saturate(1.15) contrast(1.05)";
    case "cool": return "hue-rotate(-12deg) saturate(1.05) contrast(1.05) brightness(1.02)";
    case "mono": return "grayscale(1) contrast(1.12)";
    case "film": return "contrast(1.08) saturate(0.85) sepia(0.08)";
    case "fade": return "contrast(0.88) saturate(0.8) brightness(1.03)";
    // The spec-wide looks (render src/lut.mjs bakes the exact LUT with the skin guardrail; these are close).
    case "teal_orange": return "contrast(1.08) saturate(1.06) sepia(0.06) hue-rotate(-4deg)";
    case "moody_documentary": return "saturate(0.72) contrast(1.04) brightness(1.01)";
    case "clean_high_contrast": return "contrast(1.18) saturate(1.1)";
    case "vintage_film": return "contrast(0.96) saturate(0.9) sepia(0.12) brightness(1.03)";
    default: return undefined;
  }
}

function cameraAt(spec: RenderSpec, frame: number, fps: number): number {
  const t = frame / fps;
  const z = (spec.zooms ?? []).find((z) => t >= z.start && t < z.end);
  if (!z) return 1;
  const into = frame - f(z.start, fps);
  return 1 + (z.scale - 1) * interpolate(into, [0, 4], [0, 1], { extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
}

/** The n-th main clip of an export of several (Era's footage route takes `clip=<n>`); the footage itself otherwise. */
export function clipSource(footage: string, src: number | undefined): string {
  if (!src) return footage;
  return `${footage}${footage.includes("?") ? "&" : "?"}clip=${src}`;
}

export function PreviewComposition({ spec, footage }: PreviewProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const camera = cameraAt(spec, frame, fps);
  const span = (start: number, end: number) => ({ from: f(start, fps), durationInFrames: Math.max(1, f(end, fps) - f(start, fps)) });
  // As in Main.tsx: a motion template (s.template) is drawn full frame by KitScene, as the export draws it.
  const full = spec.scenes.filter((s) => s.fullFrame || s.media || s.template);
  const over = spec.scenes.filter((s) => !s.fullFrame && !s.media && !s.template);
  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      {spec.hasFootage && footage ? (
        spec.segments.map((seg, i) => (
          <Sequence key={`v${i}`} from={seg.startFrame} durationInFrames={Math.max(1, seg.frames)} name={`cut ${i + 1}`}>
            <Video
              src={clipSource(footage, seg.src)}
              trimBefore={f(seg.srcIn, fps)}
              durationInFrames={Math.max(1, seg.frames)}
              playbackRate={seg.speed && seg.speed !== 1 ? seg.speed : 1}
              volume={seg.volume ?? 1}
              pauseWhenBuffering
              style={{ width: "100%", height: "100%", objectFit: "cover", transform: seg.zoom !== 1 ? `scale(${seg.zoom})` : undefined, filter: lookFilter(seg.look ?? spec.grade?.look) }}
            />
          </Sequence>
        ))
      ) : (
        <IdleBackdrop />
      )}
      {full.map((s, i) => (
        <Sequence key={`f${i}`} {...span(s.start, s.end)} name={`scene ${i + 1}`}>
          {s.template ? <KitScene scene={s} /> : s.media ? <MediaScene scene={s} spec={spec} /> : <FullScene scene={s} spec={spec} camera={camera} />}
        </Sequence>
      ))}
      {over.map((s, i) => (
        <Sequence key={`o${i}`} {...span(s.start, s.end)} name={`${s.type} ${i + 1}`}>
          {s.type === "text" ? <TextOverlay scene={s} spec={spec} /> : <CardScene scene={s} spec={spec} />}
        </Sequence>
      ))}
      {spec.captions.map((c, i) => (
        <Sequence key={`c${i}`} {...span(c.start, c.end)} name={`caption ${i + 1}`}>
          <CaptionView caption={c} spec={spec} />
        </Sequence>
      ))}
      {spec.transitions?.length ? <CutTransitions spec={spec} /> : null}
      {spec.voiceover?.url && <Audio src={spec.voiceover.url} />}
      {spec.music?.url && <Audio src={spec.music.url} loop volume={(spec.hasFootage || spec.voiceover?.url ? 0.18 : 0.6) * (spec.music.volume ?? 1)} />}
      {(spec.sfx ?? []).map((c, i) =>
        c.url ? (
          <Sequence key={`s${i}`} from={f(c.at, fps)} durationInFrames={Math.max(1, Math.round(fps * 3))} name={`sound ${i + 1}`}>
            <Audio src={c.url} volume={Math.min(4, Math.pow(10, (c.gain ?? 0) / 20)) * 0.5} />
          </Sequence>
        ) : null,
      )}
    </AbsoluteFill>
  );
}
