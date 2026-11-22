/**
 * Era's sound-effect library (several hundred real CC0 recordings plus Era's own designed sounds, built and stored
 * by Epoch: epoch/src/epoch/library/sfx). `sfx-library.ts` is the catalogue (generated from Epoch's manifest) (id, category, energy, length, where
 * the sound's moment is); the files are served by Epoch's `GET /v1/library/sfx/<category>/<id>.ogg`.
 *
 * `pickCue` turns a moment in an edit (a cut, a title, a card) into a real sound for the selected SFX pack: the
 * pack's families for that kind of moment, never the same file twice in a row, recent files avoided, and the same
 * choices for the same edit (seeded by the plan). The sound's `at` is set so its moment (a whoosh's peak, a hit's
 * transient, a riser's end) lands on the cut. The renderer falls back to its synthesized whoosh/hit/pop if a file
 * can't be fetched, so an edit never fails for want of a sound.
 */
import { SFX_ROWS } from "./sfx-library.ts";

export type SfxEnergy = "low" | "mid" | "high";
export type SfxSound = { id: string; category: string; energy: SfxEnergy; durationMs: number; anchorMs: number };
export type Moment = "cover" | "text" | "card" | "money" | "cta" | "build";
export type SfxPackId = "whoosh_hit" | "ui_pops" | "cinematic_risers" | "glitch_sfx";

export const SFX_SOUNDS: SfxSound[] = SFX_ROWS.map(([id, category, energy, durationMs, anchorMs]) => ({ id, category, energy, durationMs, anchorMs }));
const BY_CATEGORY = new Map<string, SfxSound[]>();
for (const s of SFX_SOUNDS) {
  const list = BY_CATEGORY.get(s.category) ?? [];
  list.push(s);
  BY_CATEGORY.set(s.category, list);
}

/** Which library families each pack uses for each kind of moment, and the energy it prefers. */
export const PACKS: Record<SfxPackId, { energy: SfxEnergy } & Record<Moment, string[]>> = {
  whoosh_hit: {
    energy: "high", cover: ["whoosh", "whoosh_fast"], text: ["hit", "impact"], card: ["pop"], money: ["cash_register", "coin"],
    cta: ["notification"], build: ["riser", "reverse_swell"],
  },
  ui_pops: {
    energy: "mid", cover: ["whoosh_fast"], text: ["pop", "click"], card: ["pop", "click"], money: ["coin"], cta: ["notification"],
    build: ["reverse_swell"],
  },
  cinematic_risers: {
    energy: "high", cover: ["whoosh_slow", "transition"], text: ["boom", "braam", "sub_drop"], card: ["whoosh_fast"],
    money: ["cash_register"], cta: ["notification"], build: ["riser"],
  },
  glitch_sfx: {
    energy: "mid", cover: ["glitch"], text: ["digital", "glitch"], card: ["click", "digital"], money: ["coin"], cta: ["digital"],
    build: ["rewind", "riser"],
  },
};

/** The renderer's synthesized fallback for each family (what plays if the file can't be fetched). */
export function fallbackSound(category: string): "whoosh" | "hit" | "pop" {
  if (/whoosh|transition|riser|swell|rewind|glitch/.test(category)) return "whoosh";
  if (/hit|impact|boom|drop|braam/.test(category)) return "hit";
  return "pop";
}

/** Small, fast, seedable PRNG (mulberry32) so an edit's sounds don't change between renders. */
export function seeded(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
  let a = (h << 13) | (h >>> 19);
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class SfxPicker {
  private recent = new Map<string, string[]>();
  private rand: () => number;
  readonly energy: SfxEnergy;
  constructor(seed: string, energy: SfxEnergy = "mid") {
    this.rand = seeded(seed);
    this.energy = energy;
  }

  /** A variant from `categories`: the preferred energy, not one of the last few used, its lead-in under `maxLeadMs`. */
  pick(categories: string[], maxLeadMs?: number): SfxSound | null {
    let pool = categories.flatMap((c) => BY_CATEGORY.get(c) ?? []);
    if (maxLeadMs !== undefined) pool = pool.filter((s) => s.anchorMs <= maxLeadMs);
    if (!pool.length) return null;
    const recent = categories.flatMap((c) => this.recent.get(c) ?? []);
    const fresh = pool.filter((s) => !recent.includes(s.id));
    if (fresh.length) pool = fresh;
    const rank = { low: 0, mid: 1, high: 2 } as const;
    const best = Math.min(...pool.map((s) => Math.abs(rank[s.energy] - rank[this.energy])));
    pool = pool.filter((s) => Math.abs(rank[s.energy] - rank[this.energy]) === best).sort((x, y) => (x.id < y.id ? -1 : 1));
    const choice = pool[Math.floor(this.rand() * pool.length)];
    const mem = this.recent.get(choice.category) ?? [];
    mem.push(choice.id);
    const keep = Math.max(1, Math.min(4, (BY_CATEGORY.get(choice.category)?.length ?? 1) - 1));
    this.recent.set(choice.category, mem.slice(-keep));
    return choice;
  }
}

/** Where a library sound is served (Epoch redirects to the stored file). */
export function sfxUrl(base: string, s: SfxSound): string {
  return `${base.replace(/\/+$/, "")}/v1/library/sfx/${s.category}/${s.id}.ogg`;
}

export function isPack(id: string | undefined): id is SfxPackId {
  return Boolean(id && id in PACKS);
}

/** A scene's own `sfx` ask ("cash register", "record_scratch", "riser"…) as library categories, if it names one. */
export function askedCategories(ask: string | undefined): string[] | null {
  if (!ask) return null;
  const key = ask.toLowerCase().replace(/[^a-z]+/g, "_").replace(/^_|_$/g, "");
  if (BY_CATEGORY.has(key)) return [key];
  const alias: Record<string, string> = {
    ka_ching: "cash_register", kaching: "cash_register", cash: "cash_register", money: "cash_register", ding: "notification",
    chime: "notification", scratch: "record_scratch", boom: "boom", swoosh: "whoosh", whoosh: "whoosh", hit: "hit",
    shutter: "camera_shutter", camera: "camera_shutter", vibrate: "phone_vibrate", buzz: "phone_vibrate", applause: "applause",
    laugh: "laugh", typing: "typing", keyboard: "typing", glitch: "glitch", riser: "riser", drop: "bass_drop", bass_drop: "bass_drop",
    pop: "pop", click: "click", tick: "ui_tick", boing: "meme", rewind: "rewind", braam: "braam",
  };
  for (const [word, cat] of Object.entries(alias)) if (key.includes(word) && BY_CATEGORY.has(cat)) return [cat];
  return null;
}
