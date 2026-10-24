import { Composition, type CalculateMetadataFunction } from "remotion";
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

export function Root() {
  return <Composition id="EraRender" component={Main} defaultProps={EMPTY} calculateMetadata={metadata} durationInFrames={30} fps={30} width={1080} height={1920} />;
}
