/**
 * Stage A QA (Rushes 6.0, edit/qa6.js) on an Era RenderSpec, before it is rendered, and Auto-Fix All: every fix is
 * a targeted change to the spec, never a re-edit, and the editor applies the whole set as one undo step.
 *
 *   QA_PACE_01   no more than 3 punch-ins in a row on a metronome (equal gaps within 10 %)
 *   QA_SHAKE_01  no hand-held shake nobody asked for
 *   QA_CAPT_01   captions read at 20 characters a second at most, and fit two lines
 *   QA_SFX_01    at most 0.5 effects a second in any 10 s, and never the same effect twice within 10 s
 *   QA_BROLL_01  B-roll cards last 1 to 6 s and stay clear of the hook's first half second
 *
 * Rule ids, severities and fix names are Rushes' (QA_RULES), so a report reads the same in both. Pure: the editor
 * (browser) and the server both run it.
 */
import type { RenderSpec, RenderCaption, RenderCue } from "../../../sandbox/render/src/types.ts";

export type QaRule = "QA_PACE_01" | "QA_SHAKE_01" | "QA_CAPT_01" | "QA_SFX_01" | "QA_BROLL_01";
export type Violation = {
  ruleId: QaRule;
  stage: "A";
  severity: "error" | "warning";
  /** What is wrong, for the customer (no rule ids, no vendor names). */
  message: string;
  /** Output seconds where it first happens. */
  at: number | null;
  /** Indexes into the spec list the rule is about (zooms, scenes, captions or sfx). */
  ids: number[];
};
export type QaOptions = { asked?: string; /** Fix only these rules (one-click fix of one check); every rule when absent. */ only?: QaRule[] };

export const LIMITS = { cps: 20, cplTall: 25, cplWide: 42, lines: 2, sfxPerSec: 0.5, sfxRepeat: 10, brollMin: 1, brollMax: 6, hook: 0.5, metronome: 3 } as const;
const SEVERITY: Record<QaRule, Violation["severity"]> = { QA_PACE_01: "error", QA_SHAKE_01: "error", QA_CAPT_01: "warning", QA_SFX_01: "error", QA_BROLL_01: "warning" };
/** Filler words (matched on the word with its punctuation stripped): the caption fix and the editor's "Remove fillers" share it. */
export const FILLER = /^(um+|uh+|erm|like|basically|actually|literally|just|really|so|okay|ok|right)$/i;

const r2 = (x: number) => Math.round(x * 100) / 100;
const v = (ruleId: QaRule, message: string, at: number | null, ids: number[]): Violation => ({ ruleId, stage: "A", severity: SEVERITY[ruleId], message, at: at == null ? null : r2(at), ids });
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// ---- the checks ------------------------------------------------------------------------------------------------

/** Runs of more than 3 punch-ins at equal gaps (within 10 %): indexes into spec.zooms. */
function metronomeRuns(spec: RenderSpec): number[][] {
  const order = spec.zooms.map((z, i) => ({ t: z.start, i })).sort((a, b) => a.t - b.t);
  const runs: number[][] = [];
  let run = order.slice(0, 1);
  for (let k = 1; k < order.length; k++) {
    const g1 = order[k].t - order[k - 1].t;
    const g0 = run.length >= 2 ? run[run.length - 1].t - run[run.length - 2].t : g1;
    if (Math.abs(g1 - g0) <= 0.1 * Math.max(g0, g1)) run.push(order[k]);
    else { if (run.length > LIMITS.metronome) runs.push(run.map((x) => x.i)); run = [order[k]]; }
  }
  if (run.length > LIMITS.metronome) runs.push(run.map((x) => x.i));
  return runs;
}

const cplOf = (spec: RenderSpec) => (spec.width > spec.height * 1.2 ? LIMITS.cplWide : LIMITS.cplTall);
/** A caption's reading speed: the most characters (spaces included) said in any 2 s of it, over 2 s. */
function cpsOf(c: RenderCaption): number {
  const words = c.words.length ? c.words : [{ text: c.text, start: c.start, end: c.end }];
  let most = 0;
  words.forEach((w, i) => {
    let chars = -1;
    for (let j = i; j < words.length && words[j].start < w.start + 2; j++) chars += words[j].text.length + 1;
    most = Math.max(most, chars / Math.max(2, words.length === 1 ? c.end - c.start : 2));
  });
  return r2(most);
}
const captionTooMuch = (spec: RenderSpec, c: RenderCaption) => cpsOf(c) > LIMITS.cps + 1e-9 || c.text.length > cplOf(spec) * LIMITS.lines;

const cueKey = (c: RenderCue) => c.id ?? c.url ?? c.sound;
/** The busiest 10 s (effects a second) and where, and the effects repeated within 10 s (indexes). */
function sfxFacts(sfx: readonly RenderCue[]) {
  const order = sfx.map((c, i) => ({ t: c.at, i, key: cueKey(c) })).sort((a, b) => a.t - b.t);
  let worst = 0, at: number | null = null;
  for (const e of order) {
    const n = order.filter((x) => x.t >= e.t - 5 && x.t < e.t + 5).length / 10;
    if (n > worst) { worst = n; at = e.t; }
  }
  const repeats = order.filter((e, k) => order.some((x, j) => j < k && x.key === e.key && e.t - x.t < LIMITS.sfxRepeat)).map((e) => e.i);
  return { worst: r2(worst), at, repeats };
}

export function stageA(spec: RenderSpec, opts: QaOptions = {}): Violation[] {
  const out: Violation[] = [];
  for (const run of metronomeRuns(spec)) out.push(v("QA_PACE_01", `${run.length} punch-ins in a row on a steady beat. Three at most, or it starts to feel mechanical.`, spec.zooms[run[0]].start, run));

  const askedShake = /\b(shake|shaky|hand-?held|earthquake)\b/i.test(opts.asked ?? "");
  const shakes = askedShake ? [] : spec.scenes.flatMap((s, i) => (s.cameraMove === "handheld" ? [i] : []));
  if (shakes.length) out.push(v("QA_SHAKE_01", `${plural(shakes.length, "scene")} with a hand-held shake nobody asked for.`, spec.scenes[shakes[0]].start, shakes));

  const heavy = spec.captions.flatMap((c, i) => (captionTooMuch(spec, c) ? [i] : []));
  if (heavy.length) out.push(v("QA_CAPT_01", `${plural(heavy.length, "caption")} too fast or too long to read (${LIMITS.cps} characters a second and two lines at most).`, spec.captions[heavy[0]].start, heavy));

  const fx = sfxFacts(spec.sfx ?? []);
  if (fx.worst > LIMITS.sfxPerSec + 1e-9 || fx.repeats.length) {
    const parts = [fx.worst > LIMITS.sfxPerSec + 1e-9 ? `${fx.worst} sound effects a second at the busiest (${LIMITS.sfxPerSec} at most)` : "", fx.repeats.length ? `${plural(fx.repeats.length, "effect")} repeated within ${LIMITS.sfxRepeat} s` : ""].filter(Boolean);
    out.push(v("QA_SFX_01", `${parts.join("; ")}.`, fx.repeats.length ? spec.sfx![fx.repeats[0]].at : fx.at, fx.repeats));
  }

  const broll = spec.scenes.flatMap((s, i) => {
    if (s.type !== "broll") return [];
    const len = s.end - s.start;
    return len < LIMITS.brollMin - 1e-9 || len > LIMITS.brollMax + 1e-9 || s.start < LIMITS.hook ? [i] : [];
  });
  if (broll.length) out.push(v("QA_BROLL_01", `${plural(broll.length, "cutaway")} shorter than 1 s, longer than 6 s, or over the first half second.`, spec.scenes[broll[0]].start, broll));
  return out;
}

// ---- Auto-Fix All ----------------------------------------------------------------------------------------------

export type FixResult = { spec: RenderSpec; did: string[]; fixed: QaRule[]; left: Violation[] };

/** Splits a caption with word timings into two at the middle word (each still a whole phrase on screen). */
function splitCaption(c: RenderCaption): RenderCaption[] {
  if (c.words.length < 2) return [c];
  const mid = Math.ceil(c.words.length / 2);
  const a = c.words.slice(0, mid), b = c.words.slice(mid);
  const text = (ws: typeof a) => ws.map((w) => w.text).join(" ");
  return [{ ...c, end: b[0].start, text: text(a), words: a }, { ...c, start: b[0].start, text: text(b), words: b }];
}

export function autoFixAll(input: RenderSpec, opts: QaOptions = {}): FixResult {
  const spec: RenderSpec = structuredClone(input);
  const found = stageA(spec, opts);
  const did: string[] = [];
  const fixed: QaRule[] = [];
  const has = (r: QaRule) => (!opts.only || opts.only.includes(r)) && found.some((x) => x.ruleId === r);

  if (has("QA_PACE_01")) {
    const drop = new Set(metronomeRuns(spec).flatMap((run) => run.filter((_, k) => k % 2 === 1)));
    const gone = spec.zooms.filter((_, i) => drop.has(i));
    spec.zooms = spec.zooms.filter((_, i) => !drop.has(i));
    // The cut pieces carry the punch-in ffmpeg draws: a piece inside a dropped zoom goes back to full frame.
    for (const s of spec.segments) {
      const a = s.startFrame / spec.fps, b = a + s.frames / spec.fps;
      if (s.zoom !== 1 && gone.some((z) => a >= z.start - 1e-6 && b <= z.end + 1e-6)) s.zoom = 1;
    }
    did.push(`Took out ${plural(drop.size, "punch-in")} so the zooms don't land on a steady beat.`);
    fixed.push("QA_PACE_01");
  }
  if (has("QA_SHAKE_01")) {
    let n = 0;
    for (const s of spec.scenes) if (s.cameraMove === "handheld") { delete s.cameraMove; n++; }
    did.push(`Steadied ${plural(n, "scene")}.`);
    fixed.push("QA_SHAKE_01");
  }
  if (has("QA_CAPT_01")) {
    let condensed = 0, split = 0;
    spec.captions = spec.captions.flatMap((c) => {
      if (!captionTooMuch(spec, c)) return [c];
      const words = c.words.filter((w) => !FILLER.test(w.text.replace(/[^\p{L}']/gu, "")));
      let next = c;
      if (words.length && words.length < c.words.length) { next = { ...c, words, text: words.map((w) => w.text).join(" ") }; condensed++; }
      if (!captionTooMuch(spec, next)) return [next];
      const parts = splitCaption(next);
      if (parts.length > 1) split++;
      return parts;
    });
    if (condensed) did.push(`Left the filler words out of ${plural(condensed, "caption")} (they are still heard).`);
    if (split) did.push(`Split ${plural(split, "long caption")} in two.`);
    if (condensed || split) fixed.push("QA_CAPT_01");
  }
  if (has("QA_SFX_01") && spec.sfx) {
    const before = spec.sfx.length;
    let kept = [...spec.sfx].sort((a, b) => a.at - b.at);
    kept = kept.filter((c, k) => !kept.slice(0, k).some((x) => cueKey(x) === cueKey(c) && c.at - x.at < LIMITS.sfxRepeat));
    // Too busy: the latest in the busiest 10 s goes, until every 10 s holds 5 at most.
    for (let guard = 0; guard < 500; guard++) {
      const busy = kept.find((e) => kept.filter((x) => x.at >= e.at - 5 && x.at < e.at + 5).length / 10 > LIMITS.sfxPerSec + 1e-9);
      if (!busy) break;
      const win = kept.filter((x) => x.at >= busy.at - 5 && x.at < busy.at + 5);
      const last = win[win.length - 1];
      kept = kept.filter((x) => x !== last);
    }
    spec.sfx = kept;
    did.push(`Took out ${plural(before - kept.length, "sound effect")}.`);
    fixed.push("QA_SFX_01");
  }
  if (has("QA_BROLL_01")) {
    let n = 0;
    for (const s of spec.scenes) {
      if (s.type !== "broll") continue;
      const start = Math.max(s.start, LIMITS.hook);
      const end = Math.min(spec.duration, Math.max(start + LIMITS.brollMin, Math.min(s.end, start + LIMITS.brollMax)));
      if (start !== s.start || end !== s.end) { s.start = r2(start); s.end = r2(end); n++; }
    }
    did.push(`Kept ${plural(n, "cutaway")} between 1 and 6 seconds, clear of the opening half second.`);
    fixed.push("QA_BROLL_01");
  }
  return { spec, did, fixed, left: stageA(spec, opts) };
}
