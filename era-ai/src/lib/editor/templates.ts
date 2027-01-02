import type { CaptionStyle, CutTransitionKind, RenderScene, RenderSpec, SegmentLook } from "../../../sandbox/render/src/types.ts";
import { kitSeconds, type KitEntry } from "../engines/kit.ts";
import { palettePick } from "../engines/seed.ts";

/**
 * What the editor's library panel offers: text and motion templates drawn by Era's own renderer (the same scene kinds
 * the AI uses), caption styles, colour looks and transitions. Everything here renders exactly as previewed.
 */

export type SceneTemplate = { id: string; label: string; hint: string; make: (at: number, text: string, palette: RenderScene["palette"]) => RenderScene };

const base = (start: number, len: number, palette: RenderScene["palette"]): Pick<RenderScene, "start" | "end" | "icons" | "palette" | "transition" | "detail"> => ({
  start, end: start + len, icons: [], palette, transition: false, detail: "Added in the editor",
});

export const SCENE_TEMPLATES: SceneTemplate[] = [
  { id: "text_pop", label: "Text pop", hint: "A bold word over the footage", make: (at, t, p) => ({ ...base(at, 1.6, p), type: "text", keywords: [t], fullFrame: false }) },
  { id: "kinetic_slam", label: "Word slam", hint: "Full-screen kinetic type", make: (at, t, p) => ({ ...base(at, 1.4, p), type: "graphic", keywords: [t], fullFrame: true, primitive: "kinetic_slam" }) },
  { id: "card", label: "Pop-up card", hint: "A card with an icon over the footage", make: (at, t, p) => ({ ...base(at, 2, p), type: "graphic", keywords: [t], icons: ["star"], fullFrame: false }) },
  { id: "chart", label: "Chart", hint: "An animated chart (put a number in the text)", make: (at, t, p) => ({ ...base(at, 2.5, p), type: "graphic", keywords: [t], fullFrame: true, primitive: "chart" }) },
  { id: "timeline", label: "Timeline", hint: "Steps along a line", make: (at, t, p) => ({ ...base(at, 2.5, p), type: "graphic", keywords: [t], fullFrame: true, primitive: "timeline" }) },
  { id: "ui_card", label: "App card", hint: "A product UI card", make: (at, t, p) => ({ ...base(at, 2.5, p), type: "graphic", keywords: [t], fullFrame: true, primitive: "ui_card" }) },
  { id: "terminal", label: "Terminal", hint: "Typed text in a terminal", make: (at, t, p) => ({ ...base(at, 2.5, p), type: "graphic", keywords: [t], fullFrame: true, primitive: "terminal" }) },
  { id: "title", label: "Title card", hint: "A full-screen title with a transition", make: (at, t, p) => ({ ...base(at, 2, p), type: "graphic", keywords: [t], fullFrame: true, primitive: "standard", transition: true, transitionType: "flash" }) },
];

export const CAPTION_STYLE_OPTIONS: { id: CaptionStyle; label: string }[] = [
  { id: "clean_pop", label: "Clean pop" },
  { id: "vu_yellow", label: "Bold yellow" },
  { id: "vu_blue", label: "Bold blue" },
  { id: "vu_glow", label: "Glow" },
  { id: "karaoke", label: "Karaoke" },
  { id: "minimal", label: "Minimal" },
  { id: "kinetic", label: "Kinetic type" },
];

/** The Caption Studio styles from Rushes, offered in the editor with its engine controls (NEXT_PUBLIC_ERA_ENGINES "editor"). */
export const ENGINE_CAPTION_STYLE_OPTIONS: { id: CaptionStyle; label: string }[] = [
  { id: "word_pill", label: "Word pill" },
  { id: "clean_block", label: "Phrase block" },
  { id: "highlighter", label: "Highlighter" },
  { id: "depth", label: "Behind the speaker" },
];

/** The caption styles the editor offers. */
export const captionStyleOptions = (engines: boolean) => (engines ? [...CAPTION_STYLE_OPTIONS, ...ENGINE_CAPTION_STYLE_OPTIONS] : CAPTION_STYLE_OPTIONS);

export const LOOK_OPTIONS: { id: SegmentLook | "default"; label: string }[] = [
  { id: "default", label: "Era grade" },
  { id: "natural", label: "Natural" },
  { id: "vivid", label: "Vivid" },
  { id: "warm", label: "Warm" },
  { id: "cool", label: "Cool" },
  { id: "film", label: "Film" },
  { id: "fade", label: "Faded" },
  { id: "mono", label: "Black & white" },
];

export const TRANSITION_OPTIONS: { id: CutTransitionKind; label: string }[] = [
  { id: "flash", label: "Flash" },
  { id: "dip_black", label: "Dip to black" },
  { id: "whip", label: "Whip" },
  { id: "zoom_blur", label: "Zoom" },
  { id: "glitch", label: "Glitch" },
  { id: "film_burn", label: "Film burn" },
];

export const ASPECT_OPTIONS: { id: RenderSpec["aspect"]; label: string }[] = [
  { id: "9:16", label: "9:16 · TikTok, Reels, Shorts" },
  { id: "1:1", label: "1:1 · Square" },
  { id: "4:5", label: "4:5 · Feed" },
  { id: "16:9", label: "16:9 · YouTube" },
];

export const SFX_CATEGORY_LABELS: Record<string, string> = {
  whoosh_fast: "Whoosh · fast", whoosh: "Whoosh", whoosh_slow: "Whoosh · slow", transition: "Whoosh into hit", riser: "Riser", reverse_swell: "Reverse swell",
  rewind: "Rewind", glitch: "Glitch", hit: "Hit", impact: "Heavy impact", boom: "Boom", sub_drop: "Sub drop", bass_drop: "Bass drop", braam: "Braam",
  pop: "Pop", click: "Click", ui_tick: "Tick", typing: "Typing", notification: "Ding", digital: "Digital beep", camera_shutter: "Camera shutter",
  phone_vibrate: "Phone buzz", coin: "Coin", cash_register: "Cash register", applause: "Applause", laugh: "Laugh", record_scratch: "Record scratch",
  stinger: "Stinger", meme: "Boing & squeak", footsteps: "Footsteps", door: "Door", paper: "Paper", foley_misc: "Foley", ambience_nature: "Nature",
  ambience_city: "City", room_tone: "Room tone",
};

/** A readable name for a library category the list above doesn't know. */
export function categoryLabel(c: string): string {
  return SFX_CATEGORY_LABELS[c] ?? c.replace(/_/g, " ").replace(/^\w/, (x) => x.toUpperCase());
}

/**
 * A short description of the timeline for the AI (when "Ask AI" is used after edits by hand), so a change it makes
 * starts from what's on the timeline now. Kept short: times rounded, long lists cut.
 */
export function timelineSummary(spec: RenderSpec, max = 6_000): string {
  const t = (s: number) => s.toFixed(1);
  const lines: string[] = [`Current timeline (edited by hand), ${t(spec.duration)} s, ${spec.aspect}:`];
  if (spec.hasFootage) {
    lines.push(
      "Cuts: " +
        spec.segments
          .map((s) => `${t(s.startFrame / spec.fps)}s=source ${s.src ? `clip ${s.src + 1} ` : ""}${t(s.srcIn)}–${t(s.srcOut)}${s.speed && s.speed !== 1 ? ` @${s.speed}x` : ""}`)
          .join("; "),
    );
  }
  if (spec.captions.length) lines.push("Captions: " + spec.captions.map((c) => `${t(c.start)}–${t(c.end)} "${c.text}"`).join("; "));
  if (spec.scenes.length) lines.push("Overlays: " + spec.scenes.map((s) => `${t(s.start)}–${t(s.end)} ${s.primitive ?? s.type} "${s.keywords.join(" ")}"`).join("; "));
  if (spec.sfx?.length) lines.push(`Sound effects at: ${spec.sfx.map((c) => t(c.at)).join(", ")} s`);
  const out = lines.join("\n");
  return out.length > max ? `${out.slice(0, max)}…` : out;
}

/**
 * A scene drawing one of the 76 motion templates (engines flag "editor"): full frame from `at`, as long as the template
 * plays with its default props. Its texts and numbers are edited in the Inspector. With a seed, it wears one of the
 * template's own colour sets other than its default, so two inserts of the same template need not look the same.
 */
export function kitScene(at: number, e: KitEntry, palette: RenderScene["palette"], seed?: string): RenderScene {
  const colours = seed ? palettePick(e.palettes, seed, e.props) : null;
  const template = colours ? { id: e.id, props: { ...colours } } : { id: e.id };
  return { ...base(at, Math.round(kitSeconds(e) * 100) / 100, palette), type: "graphic", keywords: [], fullFrame: true, template, detail: `Template: ${e.title}` };
}
