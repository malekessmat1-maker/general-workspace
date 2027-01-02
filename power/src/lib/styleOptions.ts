// BOOSTER style test options. Shared by the client UI and the server validator.

export interface StyleOption {
  id: string;
  name: string;
  note: string;
}

export const CAPTION_STYLES: StyleOption[] = [
  { id: "bold-pop", name: "Bold Pop", note: "Heavy words that pop in one at a time" },
  { id: "karaoke", name: "Karaoke Highlight", note: "Full line, the spoken word lights up" },
  { id: "minimal", name: "Minimal", note: "Small, clean, lowercase subtitles" },
  { id: "boxed", name: "Boxed", note: "Words on solid rounded boxes" },
  { id: "outline", name: "Outline", note: "Hollow outlined type with a filled active word" },
  { id: "gradient", name: "Gradient", note: "Big words with a moving colour gradient" },
  { id: "typewriter", name: "Typewriter", note: "Letters type on in a mono font" },
  { id: "bounce", name: "Bounce", note: "Playful words that bounce into place" },
  { id: "neon", name: "Neon Glow", note: "Glowing type, great on dark footage" },
  { id: "editorial", name: "Editorial Serif", note: "Elegant italic serif, documentary feel" },
  { id: "emoji", name: "Emoji Accent", note: "Bold captions with emoji on key words" },
  { id: "punch", name: "One-Word Punch", note: "A single huge word at a time, centred" },
  { id: "subtitle", name: "Classic Subtitle", note: "Two-line film subtitles at the bottom" },
  { id: "highlighter", name: "Highlighter", note: "A marker stroke sweeps behind key words" },
  { id: "glitch", name: "Glitch", note: "RGB-split words with a digital jitter" },
  { id: "stacked", name: "Stacked", note: "Words stack line by line, mixed sizes" },
  { id: "handwritten", name: "Handwritten", note: "Casual hand-drawn lettering" },
  { id: "split-color", name: "Two-Tone", note: "White captions, key words in brand colour" },
];

export const MOTION_TYPES: StyleOption[] = [
  { id: "type-1", name: "Type 1 — Clean", note: "Minimal lower-thirds, subtle text call-outs and simple zooms" },
  { id: "type-2", name: "Type 2 — Dynamic", note: "Kinetic shapes, punchy zooms, animated icons and on-screen graphics" },
  { id: "type-3", name: "Type 3 — Cinematic", note: "Layered depth, 3D-style elements, light leaks and bold transitions" },
];

/** Editing levels: three cuts of the same interview (homepage before/after and the style test). */
export interface EditLevel extends StyleOption {
  tagline: string;
  loop: string;
  poster: string;
  full: string;
}

export const EDIT_LEVELS: EditLevel[] = [
  {
    id: "light",
    name: "Light",
    tagline: "Clean & premium",
    note: "A glitch-in opening, cinematic grade, highlight captions and minimal graphics. The footage stays the star.",
    loop: "/media/real/iman-edit.mp4",
    poster: "/media/real/iman-edit.jpg",
    full: "/media/real/iman-luxury-full.mp4",
  },
  {
    id: "medium",
    name: "Medium",
    tagline: "Dynamic & engaging",
    note: "Adds punch-in reframes, kinetic captions on key words, animated numbers and B-roll cutaways on every idea.",
    loop: "/media/real/level-medium.mp4",
    poster: "/media/real/level-medium.jpg",
    full: "/media/real/level-medium-full.mp4",
  },
  {
    id: "complex",
    name: "Complex",
    tagline: "Full motion design",
    note: "Everything in Medium plus a framed HUD, layered 3D-style inserts, on-screen lists and graphics on nearly every beat.",
    loop: "/media/real/level-complex.mp4",
    poster: "/media/real/level-complex.jpg",
    full: "/media/real/level-complex-full.mp4",
  },
];

/** "Custom" is always offered. It records that none of the presets fit. */
export const CUSTOM = "custom";

export const isCaptionChoice = (v: string) => v === CUSTOM || CAPTION_STYLES.some((o) => o.id === v);
export const isMotionChoice = (v: string) => v === CUSTOM || MOTION_TYPES.some((o) => o.id === v);
export const isEditLevelChoice = (v: string) => v === CUSTOM || EDIT_LEVELS.some((o) => o.id === v);

export const optionName = (list: StyleOption[], v: string | null | undefined) =>
  !v ? "—" : v === CUSTOM ? "Custom (none of the presets)" : list.find((o) => o.id === v)?.name ?? v;

const YT = /^https?:\/\/(www\.|m\.)?(youtube\.com\/(watch\?v=|shorts\/|live\/|embed\/)|youtu\.be\/)[\w-]{6,}/i;
export const isYouTubeUrl = (u: string) => YT.test(u.trim());

/** Recognised big-file hosts for "send a link instead". */
export function linkHost(u: string): string | null {
  try {
    const h = new URL(u).hostname.replace(/^www\./, "");
    if (h.endsWith("dropbox.com") || h === "db.tt") return "Dropbox";
    if (h === "drive.google.com" || h === "docs.google.com") return "Google Drive";
    if (h.endsWith("wetransfer.com") || h === "we.tl") return "WeTransfer";
    if (h.endsWith("onedrive.live.com") || h === "1drv.ms" || h.endsWith("sharepoint.com")) return "OneDrive";
    if (h.endsWith("box.com")) return "Box";
    if (h.endsWith("frame.io") || h === "f.io") return "Frame.io";
    if (h.endsWith("youtube.com") || h === "youtu.be") return "YouTube";
    if (h.endsWith("vimeo.com")) return "Vimeo";
    return null;
  } catch {
    return null;
  }
}
