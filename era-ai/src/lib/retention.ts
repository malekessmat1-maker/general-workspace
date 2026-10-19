import { z } from "zod";

/**
 * Retention editing: cutting footage so viewers keep watching. The craft, as editors practise it:
 * win the first seconds with a hook, remove everything that isn't moving the story (silences,
 * breaths, retakes), and reset attention with a visual or audio change — a punch-in, a cutaway,
 * a text pop, a sound — at a steady rhythm, saving big transitions for section changes so they
 * keep their impact. The plan below is what the customer chooses; editors follow it.
 */

export type RetentionPace = "steady" | "fast" | "aggressive";

export const retentionPaces: readonly { id: RetentionPace; name: string; hint: string; everySeconds: readonly [number, number] }[] = [
  { id: "steady", name: "Steady", hint: "A visual change every 4–6 s · interviews, long-form, tutorials", everySeconds: [4, 6] },
  { id: "fast", name: "Fast", hint: "A visual change every 2–4 s · Shorts, Reels, TikTok", everySeconds: [2, 4] },
  { id: "aggressive", name: "Aggressive", hint: "A visual change every 1–2 s · hype edits, highlights, ads", everySeconds: [1, 2] },
];

export type RetentionTechniqueId =
  | "hook" | "dead-air" | "jump-cuts" | "zooms" | "b-roll" | "captions"
  | "text-pops" | "sfx" | "transitions" | "open-loops" | "progress-bar" | "loop";

export const retentionTechniques: readonly { id: RetentionTechniqueId; name: string; what: string; on: boolean }[] = [
  { id: "hook", name: "Hook first", what: "Open on the strongest 1–3 seconds — the payoff, the boldest line or the result — then go back into the story.", on: true },
  { id: "dead-air", name: "Cut dead air", what: "Remove silences, breaths, “um”s, false starts and repeated takes.", on: true },
  { id: "jump-cuts", name: "Jump cuts", what: "Tighten every sentence so no pause runs longer than a beat.", on: true },
  { id: "zooms", name: "Punch-in zooms", what: "Alternate the framing between cuts and push in on the key lines, so the same shot never sits still.", on: true },
  { id: "b-roll", name: "B-roll & cutaways", what: "Cover what’s being said with matching shots, screen recordings or images.", on: true },
  { id: "captions", name: "Word-by-word captions", what: "Captions with the key words highlighted, in your caption style from the style test.", on: true },
  { id: "text-pops", name: "Text & emoji pops", what: "Numbers, names and punchlines pop on screen as they’re said.", on: true },
  { id: "sfx", name: "Sound design", what: "Whooshes on cuts, pops on text, risers into reveals, music ducked under speech.", on: true },
  { id: "transitions", name: "Transitions", what: "Whip, zoom or glitch transitions on section changes only — straight cuts everywhere else.", on: true },
  { id: "open-loops", name: "Open loops", what: "Tease what’s coming next to carry viewers past the usual drop-off points.", on: false },
  { id: "progress-bar", name: "Progress bar", what: "A thin bar that fills as the video plays, so viewers see the end is close.", on: false },
  { id: "loop", name: "Seamless loop", what: "The last frame flows back into the first, so short-form replays cleanly.", on: false },
];

const techniqueIds = retentionTechniques.map((t) => t.id) as [RetentionTechniqueId, ...RetentionTechniqueId[]];

export const retentionSchema = z.object({
  pace: z.enum(["steady", "fast", "aggressive"]).default("fast"),
  techniques: z
    .array(z.enum(techniqueIds))
    .max(techniqueIds.length)
    .transform((list) => techniqueIds.filter((id) => list.includes(id))),
});

export type RetentionPlan = z.infer<typeof retentionSchema>;

export const defaultRetention: RetentionPlan = {
  pace: "fast",
  techniques: retentionTechniques.filter((t) => t.on).map((t) => t.id),
};

/** Plain-text plan for the editors (admin view and the new-project email). */
export function retentionSummary(plan: RetentionPlan): string {
  const pace = retentionPaces.find((p) => p.id === plan.pace)!;
  const chosen = retentionTechniques.filter((t) => plan.techniques.includes(t.id));
  return [
    `Retention plan — ${pace.name} pacing: a visual change every ${pace.everySeconds[0]}–${pace.everySeconds[1]} s.`,
    ...(chosen.length ? chosen.map((t) => `• ${t.name}: ${t.what}`) : ["• No extra techniques — pacing only."]),
  ].join("\n");
}
