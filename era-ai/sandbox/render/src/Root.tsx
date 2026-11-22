import { Composition, Freeze, useCurrentFrame, type CalculateMetadataFunction } from "remotion";
import { Main, type RenderProps } from "./Main";

const EMPTY: RenderProps = {
  spec: {
    version: 1, title: "Preview", kind: "caption_only", aspect: "9:16", width: 1080, height: 1920, fps: 30, durationInFrames: 30, duration: 1,
    hasFootage: false, segments: [], captions: [], scenes: [], zooms: [], safe: { top: 0.12, bottom: 0.18, left: 0.06, right: 0.06 }, language: null,
  },
  videoFile: null,
};

/** Size, frame rate and length come from the spec, so one composition renders every shape. */
const metadata: CalculateMetadataFunction<RenderProps> = ({ props }) => ({
  durationInFrames: props.spec.durationInFrames,
  fps: props.spec.fps,
  width: props.spec.width,
  height: props.spec.height,
});

/**
 * The overlay alone (transparent, no footage), one output frame per entry of `frames`: frame i shows the video's
 * frame frames[i]. The renderer passes only frames that look different, so a caption held on screen is drawn once.
 */
type OverlayProps = RenderProps & { frames: number[] };
function Overlay({ frames, ...props }: OverlayProps) {
  const i = useCurrentFrame();
  return (
    <Freeze frame={frames[Math.min(i, frames.length - 1)] ?? 0}>
      <Main {...props} overlay />
    </Freeze>
  );
}
// As long as the video itself (Remotion skips Sequences that start past a composition's end); the renderer draws
// frames 0..frames.length-1 of it.
const overlayMetadata: CalculateMetadataFunction<OverlayProps> = ({ props }) => ({
  durationInFrames: Math.max(props.frames.length, props.spec.durationInFrames),
  fps: props.spec.fps,
  width: props.spec.width,
  height: props.spec.height,
});

export function Root() {
  return (
    <>
      <Composition id="EraRender" component={Main} defaultProps={EMPTY} calculateMetadata={metadata} durationInFrames={30} fps={30} width={1080} height={1920} />
      <Composition id="EraOverlay" component={Overlay} defaultProps={{ ...EMPTY, frames: [0] }} calculateMetadata={overlayMetadata} durationInFrames={1} fps={30} width={1080} height={1920} />
    </>
  );
}
