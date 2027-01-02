import { AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { captionLayout } from "./captionStyle";
import { fonts } from "./fonts";
import { KineticView } from "./Kinetic.tsx"; // (with its ending: where capitals do not count, as on a Mac, "./Kinetic" is kinetic.ts)
import type { RenderCaption, RenderSpec } from "./types";

/**
 * The six caption templates from Era's style skills. Each caption is drawn in its own <Sequence>, so
 * useCurrentFrame() is the frame since the caption appeared; word timings are output-timeline seconds.
 * The look itself is in captionStyle.ts (pure, so the renderer can tell which frames look the same).
 * A "depth" caption with the person's matte for this frame is masked by it, over the whole frame: the speaker
 * shows in front of the words.
 */
export function CaptionView({ caption, spec }: { caption: RenderCaption; spec: RenderSpec }) {
  return caption.style === "kinetic" ? <KineticView caption={caption} spec={spec} /> : <LineCaption caption={caption} spec={spec} />;
}

function LineCaption({ caption, spec }: { caption: RenderCaption; spec: RenderSpec }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const { box, words, matte } = captionLayout(caption, spec, frame, fps, width, height, fonts);
  const body = (
    <div style={box}>
      {words.map((w, i) => <span key={i} style={w.style}>{w.text}</span>)}
    </div>
  );
  if (!matte) return body;
  const mask = `url(${staticFile(matte)})`;
  return <AbsoluteFill style={{ maskImage: mask, WebkitMaskImage: mask, maskSize: "100% 100%", WebkitMaskSize: "100% 100%", maskRepeat: "no-repeat", WebkitMaskRepeat: "no-repeat" }}>{body}</AbsoluteFill>;
}
