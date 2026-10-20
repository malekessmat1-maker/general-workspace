/** Cheap, deterministic checks before a customer spends render time. No AI call required. */
export type PlanToCheck = {
  clips?: { in: number; out: number }[];
  captions?: { start: number; end: number; text: string }[];
  overlays?: { start: number; end: number; type?: string; media?: unknown }[];
  music?: string;
};
export type QualityFinding = { severity: "blocker" | "advisory"; message: string; code: string };

export function inspectEditPlan(prompt: string, plan: PlanToCheck): QualityFinding[] {
  const findings: QualityFinding[] = [];
  const add = (severity: QualityFinding["severity"], code: string, message: string) => findings.push({ severity, code, message });
  const noBroll = /^\s*B-roll:\s*No\b/im.test(prompt) || /^\s*No B-roll\b/im.test(prompt);
  const noCaptions = /^\s*Captions:\s*No\b/im.test(prompt);
  const noGraphics = /^\s*Motion graphics:\s*None\b/im.test(prompt);
  const noMusic = /^\s*Music:\s*No\b/im.test(prompt) || /\b(?:without|no)\s+(?:background\s+)?music\b/i.test(prompt);
  const broll = (plan.overlays ?? []).some(o => /^(?:broll|b-roll)$/i.test(o.type ?? "") || Boolean(o.media));
  if (noBroll && broll) add("blocker", "unwanted-broll", "The AI added stock media or a B-roll cutaway even though B-roll is disabled.");
  if (noCaptions && (plan.captions ?? []).some(c => Boolean(c.text?.trim()))) add("blocker", "unwanted-captions", "The AI added captions even though captions are disabled.");
  if (noGraphics && (plan.overlays ?? []).some(o => /^(graphic|text)$/i.test(o.type ?? "graphic"))) add("blocker", "unwanted-graphics", "The AI added motion graphics even though you selected none.");
  if (noMusic && Boolean(plan.music)) add("blocker", "unwanted-music", "The AI requested background music even though you disabled it.");

  for (const c of plan.clips ?? []) {
    if (!Number.isFinite(c.in) || !Number.isFinite(c.out) || c.out <= c.in) {
      add("blocker", "invalid-cut", "The plan contains a cut with invalid timing.");
      break;
    }
  }
  for (const item of [...(plan.overlays ?? []), ...(plan.captions ?? [])]) {
    if (!Number.isFinite(item.start) || !Number.isFinite(item.end) || item.end <= item.start) {
      add("blocker", "invalid-timing", "The plan contains an overlay or caption with invalid timing.");
      break;
    }
  }
  if (/^\s*Motion graphics:\s*(Simple|Detailed)\b/im.test(prompt) &&
      !(plan.overlays ?? []).some(o => /^(graphic|text)$/i.test(o.type ?? "graphic"))) {
    add("advisory", "graphics-missing", "Motion graphics were requested, but none appear in the plan. Review before rendering.");
  }
  return findings;
}

export function canRenderEdit(prompt: string, plan: PlanToCheck): boolean {
  return !inspectEditPlan(prompt, plan).some(f => f.severity === "blocker");
}
