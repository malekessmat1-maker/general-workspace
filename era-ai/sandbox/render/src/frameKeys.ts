import { captionLayout } from "./captionStyle.ts";
import { transitionWindows } from "./cutTransitions.ts";
import { kineticKey } from "./kinetic.ts";
import type { RenderSpec } from "./types";

/**
 * For frames a..b of a render: a key per frame such that frames with the same key draw the same overlay (everything
 * over the footage). The renderer draws one frame per key and reuses it (render.mjs, drawOverlay). A frame inside any
 * scene is always its own; a frame with only captions is known by their exact styles, computed by the same code the
 * composition draws them with (captionStyle.ts); a frame with nothing over the footage is "empty".
 * Runs in Node (type stripping), so: erasable types only, explicit .ts imports, nothing but remotion's maths.
 */
export function frameKeys(spec: RenderSpec, a: number, b: number): string[] {
  const fps = spec.fps;
  const fr = (sec: number) => Math.round(sec * fps);
  // [from, until), as Main's <Sequence>s place them.
  const span = (start: number, end: number): [number, number] => [fr(start), fr(start) + Math.max(1, fr(end) - fr(start))];
  // Scenes, and transitions over cuts: every frame inside one is drawn.
  const scenes = [...spec.scenes.map((s) => span(s.start, s.end)), ...transitionWindows(spec).map((w): [number, number] => [w.from, w.until])];
  const caps = spec.captions.map((c, i) => ({ c, i, s: span(c.start, c.end) }));
  const names = { inter: "inter", anton: "anton", montserrat: "montserrat", arabic: "arabic" };
  const keys: string[] = [];
  for (let f = a; f <= b; f++) {
    if (scenes.some(([x, y]) => f >= x && f < y)) {
      keys.push(`f${f}`);
      continue;
    }
    const on = caps.filter(({ s }) => f >= s[0] && f < s[1]);
    keys.push(on.length ? JSON.stringify(on.map(({ c, i, s }) => [i, c.style === "kinetic" ? kineticKey(c, spec, f - s[0], fps) : captionLayout(c, spec, f - s[0], fps, spec.width, spec.height, names)])) : "empty");
  }
  return keys;
}
