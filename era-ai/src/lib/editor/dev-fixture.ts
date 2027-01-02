import type { RenderCaption, RenderSpec } from "../../../sandbox/render/src/types.ts";
import { normalize } from "./ops.ts";

/**
 * DEVELOPMENT ONLY: a sample edit for /editor/dev (screenshots and trying the timeline without an account or a job):
 * three cuts of one 30 s source, captions with word timings (fillers, a figure, a stressed word and long pauses),
 * overlapping overlays (a motion template among them), punch-ins, sounds and music.
 */
const line = (start: number, text: string, per = 0.42): RenderCaption => {
  const words = text.split(" ").map((w, k) => ({ text: w, start: start + k * per, end: start + (k + 1) * per - 0.02 }));
  return { start, end: words[words.length - 1].end, text, style: "clean_pop", words };
};

export function devFixtureSpec(): RenderSpec {
  return normalize({
    version: 1, title: "Sample edit", kind: "hybrid", aspect: "16:9", width: 1920, height: 1080, fps: 30, durationInFrames: 600, duration: 20,
    hasFootage: true,
    segments: [
      { srcIn: 1, srcOut: 8, frames: 210, startFrame: 0, zoom: 1 },
      { srcIn: 10, srcOut: 16, frames: 180, startFrame: 210, zoom: 1 },
      { srcIn: 20, srcOut: 27, frames: 210, startFrame: 390, zoom: 1 },
    ],
    captions: [
      line(0.3, "so um this is how we grew"),
      line(3.6, "the channel by 340% in"),
      line(6.9, "one year and honestly"),
      line(10.6, "you NEVER need a big"),
      line(13.4, "team uh to do it right"),
      line(17.2, "just start today"),
    ],
    scenes: [
      { start: 3.4, end: 6.4, type: "graphic", keywords: ["340%"], icons: ["star"], palette: { bg: "#0b0b0f", fg: "#ffffff", accent: "#ffd400" }, transition: false, fullFrame: false, detail: "", primitive: "chart" },
      { start: 5.2, end: 7.4, type: "text", keywords: ["GROWTH"], icons: [], palette: { bg: "#0b0b0f", fg: "#ffffff", accent: "#ffd400" }, transition: false, fullFrame: false, detail: "" },
      { start: 12.5, end: 15.5, type: "graphic", keywords: [], icons: [], palette: { bg: "#0b0b0f", fg: "#ffffff", accent: "#ffd400" }, transition: true, fullFrame: true, detail: "", template: { id: "audiogram" } },
      { start: 14.6, end: 16.4, type: "broll", keywords: ["team"], icons: [], palette: { bg: "#0b0b0f", fg: "#ffffff", accent: "#ffd400" }, transition: false, fullFrame: false, detail: "" },
    ],
    zooms: [{ start: 1, end: 2.2, scale: 1.2 }, { start: 8, end: 9.4, scale: 1.35 }],
    sfx: [{ at: 3.4, sound: "whoosh" }, { at: 5.2, sound: "pop" }, { at: 6.1, sound: "pop" }],
    music: { query: "upbeat lo-fi" },
    safe: { top: 0.1, bottom: 0.12, left: 0.05, right: 0.05 },
    language: "en",
  } as RenderSpec);
}
