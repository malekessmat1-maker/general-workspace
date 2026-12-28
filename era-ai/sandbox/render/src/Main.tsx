import { useMemo } from "react";
import { AbsoluteFill, Easing, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { CaptionView } from "./Captions";
import { LaunchFilm } from "./LaunchFilm";
import { CardScene, FullScene, IdleBackdrop, MediaScene } from "./Scenes";
import { KitScene } from "./kit/KitScene";
import { scriptLang, useScriptFonts } from "./fonts";
import { isPro, ProScene } from "./ProShort";
import { TextOverlay } from "./Pops";
import { CutTransitions } from "./Transitions";
import type { RenderSpec } from "./types";

export type RenderProps = {
  spec: RenderSpec;
  /** The cut footage (made by ffmpeg in the sandbox), a file in the bundle's public folder; null without footage. */
  videoFile: string | null;
  /**
   * Draw only what goes over the footage, on a transparent page (the renderer lays it over the cut with ffmpeg,
   * which is several times faster than Chrome passing every frame of the footage through). Default false.
   */
  overlay?: boolean;
};

const f = (seconds: number, fps: number) => Math.round(seconds * fps);

/** The punch-in at this moment (eased in over 4 frames), for full-frame scenes. ffmpeg already applied it to the footage. */
function cameraAt(spec: RenderSpec, frame: number, fps: number): number {
  const t = frame / fps;
  const z = (spec.zooms ?? []).find((z) => t >= z.start && t < z.end);
  if (!z) return 1;
  const into = frame - f(z.start, fps);
  return 1 + (z.scale - 1) * interpolate(into, [0, 4], [0, 1], { extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
}

/**
 * The whole video: the cut footage (or an animated stage), then motion scenes, then captions on top.
 * Times in the spec are output seconds; Sequences turn them into frames.
 */
export function Main({ spec, videoFile, overlay = false }: RenderProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const camera = cameraAt(spec, frame, fps);
  // Words in Japanese, Korean, Chinese, Arabic or Russian: fall back to a Noto face that has them (else empty boxes).
  const script = useMemo(() => (spec.launch ? undefined : scriptLang(JSON.stringify([spec.scenes, spec.captions]), spec.language)), [spec]);
  useScriptFonts(spec.launch ? spec.launch.lang : script);
  const span = (start: number, end: number) => ({ from: f(start, fps), durationInFrames: Math.max(1, f(end, fps) - f(start, fps)) });
  // A scene with real media is a full-frame cutaway in every style.
  // A launch film is drawn entirely by its own templates (captions, if any, still go on top).
  if (spec.launch) {
    return (
      <AbsoluteFill style={{ backgroundColor: "#000000" }}>
        <LaunchFilm launch={spec.launch} />
        {spec.captions.map((c, i) => (
          <Sequence key={`c${i}`} {...span(c.start, c.end)} name={`caption ${i}`}>
            <CaptionView caption={c} spec={spec} />
          </Sequence>
        ))}
      </AbsoluteFill>
    );
  }
  const full = spec.scenes.filter((s) => s.fullFrame || s.media || s.template || isPro(s.primitive));
  const over = spec.scenes.filter((s) => !s.fullFrame && !s.media && !s.template && !isPro(s.primitive));
  return (
    <AbsoluteFill style={{ backgroundColor: overlay ? "transparent" : "#000000" }}>
      {overlay ? null : spec.hasFootage && videoFile ? <OffthreadVideo src={staticFile(videoFile)} style={{ width: "100%", height: "100%" }} /> : <IdleBackdrop />}
      {full.map((s, i) => (
        <Sequence key={`f${i}`} {...span(s.start, s.end)} name={`scene ${i}`}>
          {s.template ? <KitScene scene={s} /> : isPro(s.primitive) ? <ProScene scene={s} spec={spec} /> : s.media ? <MediaScene scene={s} spec={spec} /> : <FullScene scene={s} spec={spec} camera={camera} />}
        </Sequence>
      ))}
      {over.map((s, i) => (
        <Sequence key={`o${i}`} {...span(s.start, s.end)} name={`${s.type} ${i}`}>
          {s.type === "text" ? <TextOverlay scene={s} spec={spec} /> : <CardScene scene={s} spec={spec} />}
        </Sequence>
      ))}
      {spec.captions.map((c, i) => (
        <Sequence key={`c${i}`} {...span(c.start, c.end)} name={`caption ${i}`}>
          <CaptionView caption={c} spec={spec} />
        </Sequence>
      ))}
      {spec.transitions?.length ? <CutTransitions spec={spec} /> : null}
    </AbsoluteFill>
  );
}
