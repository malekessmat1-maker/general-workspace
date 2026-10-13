import type { EditPrefs, Intent } from "../lib/intents.ts";

/** Example prompts. Picking one also sets the controls it implies, so the estimate matches the words. */
export type ComposerExample = { text: string; duration?: number; prefs?: EditPrefs };
export const composerExamples: Record<Intent, readonly ComposerExample[]> = {
  idea: [
    { text: "A 15-second explainer on how compound interest works, warm and simple", duration: 15 },
    { text: "A 15-second launch teaser for my budgeting app — dark, premium, one bold accent", duration: 15 },
    { text: "A 30-second story of the Silk Road, told on a map with routes drawing on", duration: 30 },
  ],
  edit: [
    { text: "Cut my podcast clip into a tight vertical short with bold captions", prefs: { pacing: "natural", motion: "none" } },
    { text: "Add pop-ups on the key words in my product demo", prefs: { pacing: "natural", motion: "type1" } },
    { text: "Make my talking-head video fast-paced: no pauses, punch-ins and a strong hook", prefs: { pacing: "retention", motion: "none" } },
  ],
  graphic: [
    { text: "A 5-second lower third for Maya Brooks, Founder of Northbound", duration: 5 },
    { text: "A 10-second end card for my app Flow: logo, tagline, download button", duration: 10 },
    { text: "A 10-second stat card that counts up to $1M in revenue", duration: 10 },
  ],
};
