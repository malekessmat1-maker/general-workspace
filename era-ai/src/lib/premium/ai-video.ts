import { MAX_SHOT_PROMPT_CHARS } from "./tiers.ts";

/**
 * AI video from a picture: sketch → realistic footage and AI effects. Safe for the browser: names, hints and the
 * prompts Era writes (sent to the model in English). Both are ordinary premium image-to-video shots (config.ts picks the
 * model, jobs.ts runs it, tiers.ts prices it per second), so they cost exactly what a premium shot of the same tier and
 * length costs, nothing else. The model, provider and their own effect catalogues stay server-side and unnamed.
 *
 * Separate from tiers.ts on purpose: convex/rpc/premium.ts imports tiers.ts, and nothing here changes what the
 * database accepts (the shots go in with no camera-move or template id).
 */

/** Every result of these tools is labelled this way (in the UI and in the downloaded file's name). */
export const AI_GENERATED_LABEL = "AI-generated";
export const AI_GENERATED_FILE_PREFIX = "era-ai-generated";

export type AiEffectId =
  | "dust_away" | "shatter" | "portal" | "day_to_night" | "snowfall" | "neon_glow" | "liquid_metal" | "bloom" | "storm_rolls_in" | "paper_fold"; // prettier-ignore

export type AiEffect = {
  id: AiEffectId;
  label: string;
  hint: string;
  /** What the model is asked to do with the picture (English). Never transforms a person's body or face. */
  instruction: string;
};

/**
 * Era's own effects, written as instructions for an image-to-video model. Chosen so none changes who a person is, their
 * body, clothing or age (those need a consent design of their own: see characters.ts).
 */
export const AI_EFFECTS: readonly AiEffect[] = [
  { id: "dust_away", label: "Dust away", hint: "The subject crumbles into drifting dust", instruction: "The main object slowly disintegrates into fine drifting dust particles that blow away to the side, the background stays still. Cinematic, realistic lighting." },
  { id: "shatter", label: "Shatter", hint: "The picture breaks like glass", instruction: "The whole frame cracks and shatters like a pane of glass, shards falling away in slow motion to reveal darkness behind." },
  { id: "portal", label: "Portal", hint: "A glowing portal opens in the scene", instruction: "A swirling glowing portal opens in the middle of the scene, light spilling out and dust pulled toward it, the camera pushes in slightly." },
  { id: "day_to_night", label: "Day to night", hint: "Time-lapse from daylight to night", instruction: "Time-lapse of the same scene from daylight to night: the light warms, the sun sets, the sky darkens and lights come on. The camera does not move." },
  { id: "snowfall", label: "Snowfall", hint: "Snow begins to fall", instruction: "Soft snow begins to fall over the whole scene and settles gently on surfaces. Calm, quiet mood, the camera barely moves." },
  { id: "neon_glow", label: "Neon glow", hint: "Edges light up in neon", instruction: "The edges and outlines of the scene light up with glowing neon lines that pulse gently in pink and cyan, the rest of the image darkens." },
  { id: "liquid_metal", label: "Liquid metal", hint: "An object turns to flowing chrome", instruction: "The main object (not a person) turns into flowing liquid chrome that ripples and reflects the surroundings, then settles back into its shape." },
  { id: "bloom", label: "Bloom", hint: "Flowers grow across the frame", instruction: "Flowers and leaves grow and bloom across the scene in a smooth time-lapse, framing the subject without covering it." },
  { id: "storm_rolls_in", label: "Storm rolls in", hint: "Dark clouds and lightning", instruction: "Dark storm clouds roll in over the scene, the light dims, wind picks up and a flash of lightning lights the sky. The camera stays steady." },
  { id: "paper_fold", label: "Paper fold", hint: "The picture folds like paper", instruction: "The picture folds up like a sheet of paper into a neat paper shape, with realistic paper texture and soft shadows." },
];

export const AI_EFFECT_IDS: readonly AiEffectId[] = AI_EFFECTS.map((e) => e.id);
export const isAiEffect = (v: unknown): v is AiEffectId => typeof v === "string" && (AI_EFFECT_IDS as readonly string[]).includes(v);
export const aiEffect = (id: string | null | undefined) => AI_EFFECTS.find((e) => e.id === id) ?? null;

/** The prompt for an effect: Era's instruction, then the customer's own words about the scene, if any. */
export function composeEffectPrompt(effect: AiEffectId, customerText = ""): string {
  const e = aiEffect(effect);
  if (!e) throw new Error("unknown effect");
  const text = customerText.trim();
  return text ? `${e.instruction}\n\nScene: ${text}` : e.instruction;
}

const SKETCH_INSTRUCTION =
  "Turn this sketch into realistic live-action video footage. Keep the exact layout, composition, shapes and proportions of the drawing; replace the lines with real, photographic materials, light and depth. No drawn lines, no cartoon look.";

/** The prompt for sketch → realistic footage: what the drawing becomes, then the customer's description, if any. */
export function composeSketchPrompt(customerText = ""): string {
  const text = customerText.trim();
  return text ? `${SKETCH_INSTRUCTION}\n\nWhat it shows: ${text}` : SKETCH_INSTRUCTION;
}

/** How long the customer's own words may be with Era's instruction in front (the whole prompt stays within the limit). */
export const maxSketchChars = () => MAX_SHOT_PROMPT_CHARS - composeSketchPrompt("x").length + 1;
export const maxEffectChars = (effect: AiEffectId) => MAX_SHOT_PROMPT_CHARS - composeEffectPrompt(effect, "x").length + 1;
