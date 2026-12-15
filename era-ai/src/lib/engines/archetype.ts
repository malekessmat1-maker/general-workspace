/**
 * An editing archetype (Rushes 6.0, edit/archetypes.js) laid on an Era RenderSpec. Era draws its own captions and
 * transitions, so an archetype here sets what the spec can carry:
 *   - the punch-in ceiling (its own, else the calm camera's 112 %), on the cut pieces and the zooms alike,
 *   - its banned transitions: a scene's transition it bans becomes a dissolve, a cut transition it bans is dropped,
 *   - its effect budget (sound effects a second),
 *   - the caption style, only when the captions are Era's defaults (a VU template the customer picked stays),
 *   - its colour look (a LUT with the skin guardrail), unless the spec already has one.
 * Returns a new spec; the one given is not touched. Server and tests only (the archetypes import every style).
 */
import { COLOR_LOOKS, type CaptionStyle, type ColorLook, type CutTransitionKind, type RenderSpec, type TransitionKind } from "../../../sandbox/render/src/types.ts";
import { archetypeOf } from "./rushes/edit/archetypes.js";
import { CALM } from "./rushes/edit/calm.js";
import { isArchetypeId, type ArchetypeId } from "./archetype-ids.ts";

type Archetype = {
  id: ArchetypeId;
  label: string;
  blurb: string;
  type: { mode: string };
  motion: { punchIn?: [number, number] };
  transitions: { use: string[]; ban: string[] };
  audio: { sfxPerSec?: [number, number] };
  color: { look: string | null };
  requiresVoiceover?: boolean;
};

/** Era's transition names, as Rushes calls them. */
const RUSHES_NAMES: Record<TransitionKind | CutTransitionKind, string[]> = {
  glitch: ["glitch"],
  whip_pan: ["whip-left", "whip-right"],
  whip: ["whip-left", "whip-right"],
  film_burn: ["burn"],
  zoom_punch: ["zoom-through", "smash"],
  zoom_blur: ["zoom-blur", "camera-blur"],
  flash: ["flash"],
  dip_black: [],
  dissolve: [],
};

const DEFAULT_CAPTIONS: ReadonlySet<CaptionStyle> = new Set(["clean_pop", "minimal", "karaoke"]);
const CAPTION_OF: Record<string, CaptionStyle> = { pop: "clean_pop", slam: "clean_pop", clean: "minimal" };

export function archetype(id: unknown): Archetype | null {
  return isArchetypeId(id) ? (archetypeOf(id) as unknown as Archetype) : null;
}

export function bans(a: Archetype, kind: TransitionKind | CutTransitionKind): boolean {
  return (RUSHES_NAMES[kind] ?? []).some((n) => a.transitions.ban.includes(n));
}

export function punchCap(a: Archetype): number {
  return a.motion.punchIn ? Math.min(1.25, a.motion.punchIn[1]) : CALM.punch;
}

export function applyArchetype(spec: RenderSpec, id: unknown): RenderSpec {
  const a = archetype(id);
  if (!a) return spec;
  const cap = punchCap(a);
  const most = a.audio.sfxPerSec ? Math.floor(a.audio.sfxPerSec[1] * spec.duration) : Infinity;
  const sfx = spec.sfx ? thin(spec.sfx, most) : spec.sfx;
  const caption = CAPTION_OF[a.type.mode];
  const look = !spec.grade && (COLOR_LOOKS as readonly (string | null)[]).includes(a.color.look) ? (a.color.look as ColorLook) : null;
  return {
    ...spec,
    archetype: a.id,
    segments: spec.segments.map((s) => (s.zoom > cap ? { ...s, zoom: cap } : s)),
    zooms: spec.zooms.map((z) => (z.scale > cap ? { ...z, scale: cap } : z)),
    scenes: spec.scenes.map((s) => (s.transitionType && bans(a, s.transitionType) ? { ...s, transitionType: "dissolve" as const } : s)),
    ...(spec.transitions ? { transitions: spec.transitions.filter((t) => !bans(a, t.kind)) } : {}),
    ...(sfx ? { sfx } : {}),
    ...(look ? { grade: { look } } : {}),
    captions: caption ? spec.captions.map((c) => (DEFAULT_CAPTIONS.has(c.style) ? { ...c, style: caption } : c)) : spec.captions,
  };
}

/** At most `most` of the cues, spread evenly over the ones there were. */
function thin<T>(cues: T[], most: number): T[] {
  if (cues.length <= most) return cues;
  if (most <= 0) return [];
  const step = cues.length / most;
  return Array.from({ length: most }, (_, i) => cues[Math.floor(i * step)]);
}
