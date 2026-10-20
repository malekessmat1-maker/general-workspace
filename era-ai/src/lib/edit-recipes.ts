import type { EditPreferences } from "../components/chat/EraGuide";

export type RecipeKind = "caption_only" | "hybrid" | "full_motion" | "other";
export type EditRecipe = {
  id: string;
  name: string;
  description: string;
  prompt: string;
  kind: RecipeKind;
  aspect: "9:16" | "16:9" | "1:1" | "4:5";
  preferences: EditPreferences;
  audioCleanup: boolean;
};

/** Presets populate the composer only. Nothing is generated, billed or uploaded until Send. */
export const EDIT_RECIPES: readonly EditRecipe[] = [
  {
    id: "clean-talking-head", name: "Clean talking head", description: "Smooth punch-ins and subtle callouts; no B-roll.",
    prompt: "Tighten the pacing and remove dead air. Add occasional smooth zooms and restrained callouts. Preserve my voice and natural delivery.",
    kind: "other", aspect: "16:9", audioCleanup: true,
    preferences: { broll: "no", graphics: "simple", captions: "no", sfx: "no", transition: "smooth" },
  },
  {
    id: "podcast-highlight", name: "Podcast highlight", description: "A focused vertical highlight with readable captions.",
    prompt: "Find the strongest self-contained talking point in this recording. Edit it into a short highlight with a strong opening and readable captions.",
    kind: "caption_only", aspect: "9:16", audioCleanup: true,
    preferences: { broll: "no", graphics: "none", captions: "yes", sfx: "no", transition: "cuts" },
  },
  {
    id: "retention-short", name: "Retention short", description: "Fast storytelling, clear text emphasis and purposeful cuts.",
    prompt: "Edit this into a concise vertical video with a compelling first three seconds, purposeful cuts and motion-graphic callouts. Don't invent extra footage.",
    kind: "hybrid", aspect: "9:16", audioCleanup: true,
    preferences: { broll: "no", graphics: "simple", captions: "yes", sfx: "no", transition: "smooth" },
  },
  {
    id: "product-explainer", name: "Product explainer", description: "UI-like motion design that makes product benefits clearer.",
    prompt: "Explain the product with premium animated feature labels, comparison graphics and clean scene transitions. Favor original product footage over stock.",
    kind: "hybrid", aspect: "16:9", audioCleanup: false,
    preferences: { broll: "no", graphics: "detailed", captions: "no", sfx: "no", transition: "smooth" },
  },
  {
    id: "kinetic-typography", name: "Kinetic typography", description: "A graphic-driven piece using shapes and animated type.",
    prompt: "Create a clean kinetic-typography video with animated phrases, graphical shapes and a carefully paced payoff. No stock cutaways.",
    kind: "full_motion", aspect: "9:16", audioCleanup: false,
    preferences: { broll: "no", graphics: "detailed", captions: "no", sfx: "no", transition: "smooth" },
  },
] as const;

export function findEditRecipe(id: string): EditRecipe | undefined {
  return EDIT_RECIPES.find((recipe) => recipe.id === id);
}
