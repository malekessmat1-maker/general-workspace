import type { EpochCameraPreset, EpochScene, EpochSceneList, EpochScenePatch, EpochVfxPreset } from "./client.ts";
import { EpochError } from "./client.ts";

/**
 * Motion: explainers, scenes, camera moves, animated stills, sketches and effects (Epoch ADR-0028). Pure helpers
 * shared by the routes (motion-routes.ts) and the pages, so they are tested without Next, a database or Epoch.
 *
 * Everything here runs on Era's engine's own rules (no model, nothing generated), so Era charges no credits for it,
 * the same as the style library and engine exports. Whether that stays free is the owner's call (HANDOVER.md).
 */

/** Epoch timeline ids (`tl_` + hex, or another engine-made id); nothing that could reach another path. */
export const TIMELINE_ID = /^tl_[A-Za-z0-9]{1,60}$/;
/** Epoch asset ids. */
export const ASSET_ID = /^as_[A-Za-z0-9]{1,60}$/;
/** Clip ids on an ETS timeline (`clip_1`, `s3bg_bg`, …). */
export const ITEM_ID = /^[A-Za-z0-9_.:-]{1,120}$/;

export const ASPECTS = ["9:16", "16:9", "1:1", "4:5"] as const;
export type Aspect = (typeof ASPECTS)[number];

/** Explainer languages Epoch writes scripts in (explainer/script.py: English and Arabic). */
export const EXPLAINER_LANGUAGES = [
  { id: "en", label: "English" },
  { id: "ar", label: "العربية" },
] as const;
export type ExplainerLanguage = (typeof EXPLAINER_LANGUAGES)[number]["id"];

/** Images Era sends to Era's engine for Animate a photo and Sketch to video (stored as the customer's own asset). */
export const IMAGE_TYPES: Readonly<Record<string, string>> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
/** Vercel functions take a body of about 4.5 MB, so a still is capped below that (the page scales big photos down). */
export const MAX_STILL_BYTES = 4_000_000;

/** The file starts the way its type says (PNG, JPEG, WebP), so a renamed file isn't sent as an image. */
export function imageMatches(b: Uint8Array, ext: string): boolean {
  if (ext === "png") return b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  if (ext === "jpg") return b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  if (ext === "webp") return b.length > 12 && String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP";
  return false;
}

// ── wording: no vendor or model names ever reach a customer ──

const VENDOR = /\b(modal|blender|seedance|kling|higgsfield|claude|anthropic|openai|gpt|sora|veo|runway|pika|luma|midjourney|stable ?diffusion|flux|birefnet|skia|nvenc|ffmpeg|numpy|gpu|lora|epoch|motionvid)\b/i;

/** A catalogue string fit to show: trimmed, capped, and dropped (null) if it names a vendor, model or internal. */
export function customerText(v: unknown, max = 160): string | null {
  if (typeof v !== "string") return null;
  const t = v.replace(/\s+/g, " ").trim().slice(0, max);
  return t && !VENDOR.test(t) ? t : null;
}

export type PublicCameraPreset = { id: string; label: string; description: string; layered: boolean; seconds: number; onVideo: boolean; tags: string[] };
export type PublicVfxPreset = { id: string; label: string; description: string };

const PRESET_ID = /^[a-z0-9_]{1,40}$/;

export function publicCameraPresets(list: readonly EpochCameraPreset[]): PublicCameraPreset[] {
  const out: PublicCameraPreset[] = [];
  for (const p of list ?? []) {
    const label = customerText(p?.label, 40);
    if (!p || !PRESET_ID.test(String(p.id)) || !label) continue;
    out.push({
      id: p.id, label, description: customerText(p.description) ?? "", layered: p.layered === true,
      seconds: Number.isFinite(p.default_seconds) ? Math.min(30, Math.max(1, p.default_seconds)) : 5,
      onVideo: Array.isArray(p.works_on) && p.works_on.includes("video"),
      tags: (p.tags ?? []).filter((t) => typeof t === "string" && !VENDOR.test(t)).slice(0, 6),
    }); // prettier-ignore
  }
  return out;
}

export function publicVfxPresets(list: readonly EpochVfxPreset[]): PublicVfxPreset[] {
  const out: PublicVfxPreset[] = [];
  for (const p of list ?? []) {
    const label = customerText(p?.label, 40);
    if (!p || !PRESET_ID.test(String(p.id)) || !label) continue;
    out.push({ id: p.id, label, description: customerText(p.description) ?? "" });
  }
  return out;
}

// ── scenes ──

/** Which parameter holds a scene's on-screen title, by its template (Epoch explainer/chat.py `_TEXT_KEY`). */
export const TITLE_KEY: Readonly<Record<string, string>> = {
  explainer_point: "headline", explainer_question: "question", title_impact: "title", explainer_steps: "title",
  explainer_definition: "term", outro_thanks: "title", popup_checklist: "title", counter_stat: "label", explainer_compare: "title",
}; // prettier-ignore

export type PublicScene = {
  index: number;
  id: string;
  kind: string;
  template: string;
  label: string;
  /** The words on screen that "Retitle" changes. */
  title: string;
  /** A point scene's line under its title (empty for other kinds). */
  body: string;
  narration: string;
  start: number;
  seconds: number;
  /** A voiceover is in this scene's slot. */
  voiced: boolean;
};

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v * 1000) / 1000 : 0);

export function publicScene(s: EpochScene): PublicScene {
  const key = TITLE_KEY[s.template];
  const params = s.params ?? {};
  return {
    index: Math.trunc(num(s.index)),
    id: str(s.id, 40),
    kind: str(s.kind, 20),
    template: str(s.template, 60),
    label: str(s.label, 80),
    title: (key ? str(params[key], 120) : "") || str(s.label, 80),
    body: s.template === "explainer_point" ? str(params.body, 200) : "",
    narration: str(s.narration, 600),
    start: num(s.start),
    seconds: num(s.seconds),
    voiced: Boolean(s.voiceover?.asset_id),
  };
}

export function publicScenes(l: EpochSceneList): { seconds: number; scenes: PublicScene[] } {
  return { seconds: num(l?.seconds), scenes: (l?.scenes ?? []).map(publicScene).sort((a, b) => a.index - b.index) };
}

/** The scene patch that changes its on-screen title (and its label, which the strip shows). */
export function retitlePatch(s: Pick<EpochScene, "template">, title: string): EpochScenePatch {
  const key = TITLE_KEY[s.template];
  const t = title.trim().slice(0, 80);
  return key ? { label: t, params: { [key]: t } } : { label: t };
}

/**
 * Reordering. Era's engine rebuilds a scene in place but has no "move", so moving a scene one place swaps the
 * contents of two neighbouring scenes made from the same template (a point with a point, a step with a step), each
 * keeping its position's number. Scenes with a voiceover in their slot don't move (the voice belongs to the words).
 */
export function swapRefusal(a: EpochScene | undefined, b: EpochScene | undefined): string | null {
  if (!a || !b) return "There's no scene there to swap with.";
  if (a.template !== b.template) return "Only scenes of the same kind can swap places. Ask Era to restructure it instead.";
  if (a.voiceover?.asset_id || b.voiceover?.asset_id) return "A scene with a voiceover can't move. Remove the voiceover first.";
  return null;
}

/** The two patches that swap scenes `a` and `b` (a gets b's content and the other way round). */
export function swapPatches(a: EpochScene, b: EpochScene): [EpochScenePatch, EpochScenePatch] {
  const content = (s: EpochScene, keepNumber: unknown): EpochScenePatch => {
    const params = { ...(s.params ?? {}) };
    if (keepNumber !== undefined) params.number = keepNumber;
    else delete params.number;
    return { params, narration: s.narration ?? "", label: s.label, seconds: s.seconds };
  };
  return [content(b, a.params?.number), content(a, b.params?.number)];
}

// ── the timeline as the editor sees it ──

type RT = { value?: unknown; rate?: unknown } | undefined;
const sec = (t: RT) => (t && typeof t.value === "number" && typeof t.rate === "number" && t.rate > 0 ? t.value / t.rate : 0);

export type PictureClip = { id: string; kind: "video" | "image"; assetId: string; start: number; seconds: number; name: string; effects: string[] };
export type TimelineSummary = {
  id: string;
  title: string;
  width: number;
  height: number;
  seconds: number;
  /** Picture clips a camera move or an effect can go on (the scenes' own graphics aren't clips). */
  clips: PictureClip[];
};

/** An ETS document (GET /v1/timelines/{id}) reduced to what the Motion editor needs; no storage paths, no internals. */
export function timelineSummary(id: string, doc: Record<string, unknown> | null | undefined): TimelineSummary {
  const d = (doc ?? {}) as {
    title?: unknown; canvas?: { width?: unknown; height?: unknown }; duration?: RT;
    assets?: { id?: unknown; kind?: unknown }[]; tracks?: { kind?: unknown; items?: Record<string, unknown>[] }[];
  }; // prettier-ignore
  const kinds = new Map<string, string>();
  for (const a of d.assets ?? []) if (typeof a?.id === "string" && typeof a.kind === "string") kinds.set(a.id, a.kind);
  const clips: PictureClip[] = [];
  for (const t of d.tracks ?? []) {
    for (const it of t?.items ?? []) {
      if (it?.type !== "clip" || typeof it.id !== "string" || !ITEM_ID.test(it.id) || typeof it.asset_ref !== "string") continue;
      const kind = kinds.get(it.asset_ref);
      if (kind !== "video" && kind !== "image") continue;
      const speed = typeof it.speed === "number" && it.speed > 0 ? it.speed : 1;
      const effects = Array.isArray(it.effects) ? (it.effects as { name?: unknown }[]).map((e) => str(e?.name, 40)).filter(Boolean) : [];
      clips.push({
        id: it.id, kind, assetId: it.asset_ref, start: num(sec(it.timeline_start as RT)),
        seconds: num((sec(it.source_out as RT) - sec(it.source_in as RT)) / speed),
        name: customerText(it.name, 60) ?? (kind === "video" ? "Video clip" : "Picture"), effects,
      }); // prettier-ignore
    }
  }
  clips.sort((a, b) => a.start - b.start);
  const w = Number(d.canvas?.width), h = Number(d.canvas?.height);
  return {
    id,
    title: customerText(d.title, 120) ?? "Untitled",
    width: Number.isFinite(w) && w > 0 ? w : 1080,
    height: Number.isFinite(h) && h > 0 ? h : 1920,
    seconds: num(sec(d.duration)),
    clips,
  };
}

// ── errors in customers' words ──

const MOTION_ERRORS: Record<string, string> = {
  needs_brain: "Era can't make that change yet. Try something simpler, like “make the title bigger”, “slower” or “add a scene about pricing”.",
  not_an_explainer: "This video has no scenes to edit.",
  last_scene: "A video needs at least one scene.",
  scene_not_found: "That scene isn't there any more. Reload to see the latest scenes.",
  invalid_prompt: "Describe what the video should explain, in a sentence or two.",
  unknown_template: "Pick one of the structures shown.",
  unknown_style: "Pick one of the styles shown.",
  unknown_camera: "That camera move isn't available. Pick another.",
  unknown_vfx: "That effect isn't available. Pick another.",
  item_not_found: "That clip isn't on the timeline any more.",
  not_a_clip: "Camera moves go on pictures and video clips.",
  too_short: "That clip is too short for this move. Pick a shorter move or a longer clip.",
  no_room: "There's no room for that effect there.",
  image_not_ready: "The picture is still being processed. Try again in a moment.",
  image_too_large: "That picture is too large.",
  unreadable_image: "That file couldn't be read as a picture. Try a PNG or JPEG.",
  no_person: "No clear person was found in the picture. Try another move.",
  not_a_sketch: "That looks like a photo, not a drawing. Use a drawing on plain paper, or draw one here.",
  no_drawing: "No lines were found. Draw with darker, thicker lines, or take the photo in better light.",
  invalid_timeline: "That change would break the video, so it wasn't made.",
  invalid_scene: "That scene change isn't possible.",
  nothing_to_undo: "There's nothing to undo.",
  timeline_not_found: "That video isn't available any more.",
};

/** Like friendlyEpochError, for the Motion codes (Epoch's own wording is for developers). */
export function motionErrorText(e: unknown, fallback: (e: unknown) => string): string {
  if (e instanceof EpochError && MOTION_ERRORS[e.code]) return MOTION_ERRORS[e.code];
  return fallback(e);
}

/** Shown wherever a Motion tool is switched on but Era's engine doesn't answer (e.g. it's paused). */
export const ENGINE_UNAVAILABLE = "Era's motion engine is unavailable right now. Your work is safe; please try again later.";
