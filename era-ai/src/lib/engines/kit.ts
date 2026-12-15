/**
 * The 76 motion templates (Rushes 7.3, drawn by sandbox/render/src/kit) on Era's side: what the editor lists and the
 * checks a template scene from the browser goes through before a render (lib/editor/manual-spec.ts). Pure.
 */
import { KIT_CATALOG, type KitEntry } from "./kit-catalog.ts";

export type { KitEntry };
const BY_ID = new Map(KIT_CATALOG.map((e) => [e.id, e]));
export const kitEntry = (id: unknown): KitEntry | null => (typeof id === "string" && BY_ID.get(id)) || null;
/** What the Library shows: the template's own name (its first title). */
export const kitTitle = (e: KitEntry): string => e.title;
/** A template's length in seconds with its default props. */
export const kitSeconds = (e: KitEntry): number => e.frames / e.fps;

const MAX_TEXT = 400;
const MAX_ITEMS = 24;

/** A value shaped like the default it replaces (same kind; arrays of the same kind of item), bounded; else null. */
function like(def: unknown, v: unknown, depth: number): unknown {
  if (typeof def === "string") return typeof v === "string" ? v.slice(0, MAX_TEXT) : null;
  if (typeof def === "number") return typeof v === "number" && Number.isFinite(v) ? Math.max(-1e12, Math.min(1e12, v)) : null;
  if (typeof def === "boolean") return typeof v === "boolean" ? v : null;
  if (Array.isArray(def)) {
    if (!Array.isArray(v) || depth > 3) return null;
    const item = def[0];
    const out = v.slice(0, MAX_ITEMS).map((x) => (item === undefined ? (typeof x === "string" || typeof x === "number" ? x : null) : like(item, x, depth + 1)));
    return out.every((x) => x !== null) ? out : null;
  }
  if (def && typeof def === "object") {
    if (!v || typeof v !== "object" || Array.isArray(v) || depth > 3) return null;
    const out: Record<string, unknown> = {};
    for (const [k, d] of Object.entries(def as Record<string, unknown>)) {
      if (!(k in (v as object))) continue;
      const x = like(d, (v as Record<string, unknown>)[k], depth + 1);
      if (x !== null) out[k] = x;
    }
    return out;
  }
  return null;
}

/**
 * A template scene's `template` from the browser, made safe: a known id, and only props the template has, each the
 * kind of value it expects. Unknown ids give null (the scene draws as an ordinary one).
 */
export function cleanTemplate(raw: unknown): { id: string; props?: Record<string, unknown> } | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as { id?: unknown; props?: unknown };
  const e = kitEntry(r.id);
  if (!e) return null;
  const props = r.props && typeof r.props === "object" ? (like(e.props, r.props, 0) as Record<string, unknown>) : null;
  return props && Object.keys(props).length ? { id: e.id, props } : { id: e.id };
}
