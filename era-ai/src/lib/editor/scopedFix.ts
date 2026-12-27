import type { RenderSpec } from "../../../sandbox/render/src/types.ts";

/**
 * "Click the part of the timeline you don't like and tell Era what to fix": the instruction a scoped revision sends
 * (the item or time range, and the customer's comment), and what changed when the revision comes back, so the editor
 * can highlight it and offer Keep / Revert.
 *
 * The editor sends the text through its usual revision call (ManualEditor's askAi); nothing here talks to a server.
 * Pure: runs in Node tests (type stripping), explicit .ts imports only.
 */

export type ScopedKind = "segments" | "captions" | "scenes" | "zooms" | "sfx" | "transitions" | "voiceover" | "music";
export type ScopedTarget = { kind: ScopedKind; i: number } | { range: { start: number; end: number } };
export type ChangedItem = { kind: "segments" | "captions" | "scenes" | "zooms" | "sfx"; i: number };

const t = (x: number) => `${x.toFixed(2)} s`;
const quote = (s: string, n = 80) => `"${s.replace(/\s+/g, " ").trim().slice(0, n)}"`;

/** Where a target sits on the timeline, or null when it no longer exists. */
export function targetSpan(spec: RenderSpec, target: ScopedTarget): { start: number; end: number } | null {
  if ("range" in target) return target.range.end > target.range.start ? target.range : null;
  const { kind, i } = target;
  if (kind === "segments") {
    const s = spec.segments[i];
    return s ? { start: s.startFrame / spec.fps, end: (s.startFrame + s.frames) / spec.fps } : null;
  }
  if (kind === "captions" || kind === "scenes" || kind === "zooms") {
    const x = (spec[kind] ?? [])[i];
    return x ? { start: x.start, end: x.end } : null;
  }
  if (kind === "sfx") {
    const c = spec.sfx?.[i];
    return c ? { start: c.at, end: c.at + 0.5 } : null;
  }
  if (kind === "transitions") {
    const s = spec.segments[i];
    return s ? { start: s.startFrame / spec.fps - 0.25, end: s.startFrame / spec.fps + 0.25 } : null;
  }
  return { start: 0, end: spec.duration };
}

/** The item in words: what it is and what it shows. */
function describe(spec: RenderSpec, target: Exclude<ScopedTarget, { range: unknown }>): string {
  const { kind, i } = target;
  if (kind === "segments") return `footage clip ${i + 1}`;
  if (kind === "captions") return `the caption ${quote(spec.captions[i]?.text ?? "")}`;
  if (kind === "scenes") {
    const s = spec.scenes[i];
    if (!s) return "an overlay";
    const what = s.template ? `the ${s.template.id} motion template` : s.media ? `the ${s.media.kind} cutaway` : s.type === "text" ? "the text pop" : `the ${s.primitive && s.primitive !== "standard" ? s.primitive : s.fullFrame ? "full-frame graphic" : "card"} overlay`;
    return `${what}${s.keywords.length ? ` (${quote(s.keywords.join(" "), 60)})` : ""}`;
  }
  if (kind === "zooms") return `the punch-in (scale ${spec.zooms[i]?.scale ?? 1})`;
  if (kind === "sfx") return `the ${spec.sfx?.[i]?.sound ?? ""} sound effect`;
  if (kind === "transitions") return `the transition into clip ${i + 1}`;
  return kind === "voiceover" ? "the voiceover" : "the background music";
}

/**
 * The revision instruction for a comment on one item or one stretch of the timeline: the item's id, kind and times,
 * the comment, and the rule that everything else stays as it is.
 */
export function scopedInstruction(spec: RenderSpec, target: ScopedTarget, comment: string): string {
  const span = targetSpan(spec, target);
  const where = span ? `${t(span.start)} to ${t(span.end)}` : "on the timeline";
  const ask = comment.replace(/\s+/g, " ").trim().slice(0, 1_000);
  if ("range" in target) {
    const said = spec.captions.filter((c) => span && c.start < span.end && c.end > span.start).map((c) => c.text).join(" ");
    return [
      `Fix only the stretch of the video from ${where}${said ? ` (where it says ${quote(said, 160)})` : ""}, and leave the rest of the edit exactly as it is.`,
      `Scope: time range ${where}.`,
      `The customer's comment: ${ask}`,
    ].join("\n");
  }
  return [
    `Fix only ${describe(spec, target)} at ${where}, and leave the rest of the edit exactly as it is.`,
    `Scope: item ${target.kind}#${target.i} (kind ${target.kind}, ${where}).`,
    `The customer's comment: ${ask}`,
  ].join("\n");
}

/**
 * The items of `after` that are new or different from `before` (an item that only moved because an earlier cut
 * changed counts as changed: it is what the customer should look at), and whether anything changed at all.
 */
export function diffSpecs(before: RenderSpec, after: RenderSpec): { changed: ChangedItem[]; removed: number; any: boolean } {
  // (`removed` counts items gone beyond the ones that changed: a changed caption is one change, not a change and a removal.)
  const changed: ChangedItem[] = [];
  let removed = 0;
  const keyOf = (x: unknown) => JSON.stringify(x);
  for (const kind of ["segments", "captions", "scenes", "zooms", "sfx"] as const) {
    const old = new Map<string, number>();
    for (const x of (before[kind] ?? []) as unknown[]) {
      const k = keyOf(x);
      old.set(k, (old.get(k) ?? 0) + 1);
    }
    let mine = 0;
    ((after[kind] ?? []) as unknown[]).forEach((x, i) => {
      const k = keyOf(x);
      const n = old.get(k) ?? 0;
      if (n > 0) old.set(k, n - 1);
      else {
        changed.push({ kind, i });
        mine++;
      }
    });
    // Old items left unmatched are the changed ones' old selves, and beyond those, the removed ones.
    let left = 0;
    for (const n of old.values()) left += n;
    removed += Math.max(0, left - mine);
  }
  const other = keyOf({ ...before, segments: 0, captions: 0, scenes: 0, zooms: 0, sfx: 0 }) !== keyOf({ ...after, segments: 0, captions: 0, scenes: 0, zooms: 0, sfx: 0 });
  return { changed, removed, any: changed.length > 0 || removed > 0 || other };
}
