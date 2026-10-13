import type { MotionTypeId } from "../content/motion.ts";
import type { Output } from "./credits.ts";

/**
 * The first decision in the composer: what the customer wants to do. Each intention maps onto the
 * existing outputs (which the API, billing and saved projects still use), so nothing downstream
 * changes:
 *   idea    → "motion"
 *   graphic → "graphic"
 *   edit    → "cut" | "director" | "retention", chosen from the editing preferences below.
 */
export type Intent = "idea" | "edit" | "graphic";

export const intents: readonly { id: Intent; name: string; short: string; hint: string }[] = [
  { id: "idea", name: "Create from an idea", short: "From an idea", hint: "Describe it. No footage needed." },
  { id: "edit", name: "Edit my footage", short: "My footage", hint: "Upload a video to cut, caption and animate." },
  { id: "graphic", name: "Animate a graphic", short: "A graphic", hint: "A title, lower third or stat card for your own edit." },
];

/** Editing pace: a natural cut, or a retention edit paced to keep viewers watching. */
export type Pacing = "natural" | "retention";
/** Motion on top of the edit: none, one motion type, or whatever the saved Style Test chose. */
export type MotionPref = "none" | "style-test" | MotionTypeId;
export type EditPrefs = { pacing: Pacing; motion: MotionPref };

export const DEFAULT_EDIT_PREFS: EditPrefs = { pacing: "natural", motion: "type1" };

export const pacingOptions: readonly { id: Pacing; name: string; hint: string }[] = [
  { id: "natural", name: "Natural", hint: "A clean cut at your pace" },
  { id: "retention", name: "Retention", hint: "Fast-paced to keep people watching" },
];

export const motionOptions: readonly { id: Exclude<MotionPref, "style-test">; name: string; hint: string }[] = [
  { id: "none", name: "None", hint: "Captions only" },
  { id: "type1", name: "Pop-ups", hint: "Icons, stickers and labels" },
  { id: "type3", name: "Hybrid", hint: "Graphics woven into your shots" },
  { id: "type2", name: "Full motion", hint: "Full-screen animated scenes" },
];

export function intentOf(output: Output): Intent {
  if (output === "motion") return "idea";
  if (output === "graphic") return "graphic";
  return "edit";
}

/**
 * The output for an intention. A retention edit already includes its own text pops, punch-ins and
 * sound design, so the motion preference only applies to a natural cut (AI Director when motion is
 * on, a straight edit when it's off).
 */
export function outputFor(intent: Intent, prefs: EditPrefs = DEFAULT_EDIT_PREFS): Output {
  if (intent === "idea") return "motion";
  if (intent === "graphic") return "graphic";
  if (prefs.pacing === "retention") return "retention";
  return prefs.motion === "none" ? "cut" : "director";
}

/** Editing preferences that reproduce an existing output (for old links, drafts and saved state). */
export function prefsFor(output: Output, hasStyleTest = false): EditPrefs {
  if (output === "retention") return { pacing: "retention", motion: "none" };
  if (output === "cut") return { pacing: "natural", motion: "none" };
  return { pacing: "natural", motion: hasStyleTest ? "style-test" : "type1" };
}

/** Motion types to price and send for the current preferences (undefined = use the Style Test brief). */
export function motionTypesFor(prefs: EditPrefs): readonly MotionTypeId[] | undefined {
  if (prefs.pacing === "retention" || prefs.motion === "none" || prefs.motion === "style-test") return undefined;
  return [prefs.motion];
}

/**
 * Reads the intention from a /create URL. New links use ?intent=; older ones use ?output= or
 * ?mode=edit|generate, which keep working.
 */
export function intentFromParams(params: { intent?: string; output?: string; mode?: string }, validOutputs: readonly string[]): { intent: Intent; output: Output } {
  const intent = params.intent === "idea" || params.intent === "edit" || params.intent === "graphic" ? params.intent : null;
  if (params.output && validOutputs.includes(params.output)) {
    const output = params.output as Output;
    return { intent: intentOf(output), output };
  }
  if (intent) return { intent, output: outputFor(intent) };
  if (params.mode === "edit") return { intent: "edit", output: "director" };
  return { intent: "idea", output: "motion" };
}
