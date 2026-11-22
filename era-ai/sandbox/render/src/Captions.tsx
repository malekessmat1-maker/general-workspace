import { useCurrentFrame, useVideoConfig } from "remotion";
import { captionLayout } from "./captionStyle";
import { fonts } from "./fonts";
import type { RenderCaption, RenderSpec } from "./types";

/**
 * The six caption templates from Era's style skills. Each caption is drawn in its own <Sequence>, so
 * useCurrentFrame() is the frame since the caption appeared; word timings are output-timeline seconds.
 * The look itself is in captionStyle.ts (pure, so the renderer can tell which frames look the same).
 */
export function CaptionView({ caption, spec }: { caption: RenderCaption; spec: RenderSpec }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const { box, words } = captionLayout(caption, spec, frame, fps, width, height, fonts);
  return (
    <div style={box}>
      {words.map((w, i) => <span key={i} style={w.style}>{w.text}</span>)}
    </div>
  );
}
