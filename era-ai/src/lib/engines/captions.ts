/**
 * One layer of captions (Rushes 7.3 engine/arrange.js, rule 1), for Era's specs (flag "arrange"): a text pop that
 * repeats, word for word and in order, what the captions on screen are saying at that moment says the same thing
 * twice in two places. The captions made from the speech win, so that pop is left out. A one-word pop (a figure,
 * a name) stays unless it is the caption's whole text: emphasis on a word is not a repeat.
 */
import { plainWords } from "./rushes/engine/arrange.js";
import type { RenderCaption, RenderScene } from "../../../sandbox/render/src/types.ts";

const words = (s: string): string[] => plainWords(s) as string[];

/** Whether `run` appears in `seq` as consecutive words. */
function contains(seq: string[], run: string[]): boolean {
  if (!run.length || run.length > seq.length) return false;
  outer: for (let i = 0; i + run.length <= seq.length; i++) {
    for (let j = 0; j < run.length; j++) if (seq[i + j] !== run[j]) continue outer;
    return true;
  }
  return false;
}

/** Is this scene a text pop repeating the captions on screen with it? */
export function repeatsCaptions(scene: RenderScene, captions: RenderCaption[]): boolean {
  // The planner's figures and key words are drawn as graphics, not as a second line of captions: they stay.
  if (scene.type !== "text" || scene.fullFrame || scene.primitive === "stat_pop" || scene.primitive === "key_phrase") return false;
  const run = words(scene.keywords.join(" "));
  if (!run.length) return false;
  const on = captions.filter((c) => c.start < scene.end && c.end > scene.start);
  if (!on.length) return false;
  if (run.length === 1) return on.some((c) => words(c.text).join(" ") === run[0]);
  return contains(on.flatMap((c) => words(c.text)), run);
}

/** The scenes without the text pops that repeat the captions. Answers the scenes kept and how many were left out. */
export function oneCaptionLayer(scenes: RenderScene[], captions: RenderCaption[]): { scenes: RenderScene[]; dropped: number } {
  const kept = scenes.filter((s) => !repeatsCaptions(s, captions));
  return { scenes: kept, dropped: scenes.length - kept.length };
}
