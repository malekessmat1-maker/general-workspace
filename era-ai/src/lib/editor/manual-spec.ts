import type {
  CameraMove,
  CaptionStyle,
  MotionPrimitive,
  RenderCaption,
  RenderCue,
  RenderCutTransition,
  RenderScene,
  RenderSegment,
  RenderSpec,
  RenderZoom,
  SceneIcon,
  SceneMedia,
  TransitionKind,
  VfxLook,
} from "../../../sandbox/render/src/types.ts";
import { COLOR_LOOKS, CUT_TRANSITIONS, SEGMENT_LOOKS, type ColorLook } from "../../../sandbox/render/src/types.ts";
import { brollUrl } from "../claude/broll.ts";
import { isOwnAttachmentKey } from "../studio/media.ts";
import { SFX_SOUNDS, fallbackSound, sfxUrl } from "../render/sfx.ts";
import { normalize } from "./ops.ts";
import { browserMediaUrl } from "../media/proxy.ts";
import { isArchetypeId } from "../engines/archetype-ids.ts";
import { cleanTemplate } from "../engines/kit.ts";

/**
 * SERVER ONLY. Turns a timeline edited by hand in the browser (the preview spec, with its browser-only URLs) back
 * into a spec the renderer can trust. Nothing the browser sends is used as is:
 *
 *   - shape, frame rate, footage, language, voiceover and music come from the plan's own server-built spec (`base`);
 *     the browser can only remove the voiceover or music, or change the music's level;
 *   - every number is bounded and every name checked against the renderer's own lists;
 *   - media: the customer's own files by key (checked to be theirs), their b-roll by number, or a URL the server
 *     itself found for this plan (or a stock host it uses). Anything else is dropped;
 *   - sound effects: library ids only, resolved to their URL here.
 *
 * The result is normalised (pieces back to back, lengths and times consistent).
 */

const CAPTION_STYLES: readonly CaptionStyle[] = ["vu_blue", "vu_yellow", "vu_glow", "clean_pop", "karaoke", "minimal", "word_pill", "clean_block", "highlighter", "depth", "kinetic"];
const ICONS: readonly SceneIcon[] = ["phone", "megaphone", "heart", "tag", "burst", "arrow", "star", "box"];
const TRANSITION_TYPES: readonly TransitionKind[] = ["film_burn", "glitch", "whip_pan", "flash", "zoom_punch", "dissolve"];
const PRIMITIVES: readonly MotionPrimitive[] = ["chart", "timeline", "ui_card", "terminal", "kinetic_slam", "standard"];
const CAMERA: readonly CameraMove[] = ["crash_zoom", "dolly_in", "dutch_tilt", "handheld", "parallax_3d", "speed_ramp"];
const VFX: readonly VfxLook[] = ["halation", "chromatic", "anamorphic", "crt_vhs"];
const ASPECTS: Record<RenderSpec["aspect"], [number, number]> = { "9:16": [1080, 1920], "16:9": [1920, 1080], "1:1": [1080, 1080], "4:5": [1080, 1350] };

/** Hosts Era's own media search and image generator hand out (lib/render/media.ts, generate.ts, epoch-media.ts). */
const MEDIA_HOSTS = [
  /(^|\.)pexels\.com$/, /(^|\.)pixabay\.com$/, /(^|\.)openverse\.org$/, /(^|\.)wikimedia\.org$/, /(^|\.)flickr\.com$/, /(^|\.)staticflickr\.com$/,
  /^cdn\.jsdelivr\.net$/, /^image\.pollinations\.ai$/, /(^|\.)modal\.run$/, /(^|\.)r2\.dev$/, /(^|\.)r2\.cloudflarestorage\.com$/,
];

export const MAX_MANUAL_SPEC_BYTES = 400_000;

export class ManualSpecError extends Error {}

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === "object" && x !== null && !Array.isArray(x);
const num = (x: unknown, lo: number, hi: number, dflt: number): number => (typeof x === "number" && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : dflt);
const str = (x: unknown, max: number): string => (typeof x === "string" ? x.replace(/[\u0000-\u001f]/g, " ").slice(0, max) : "");
const oneOf = <T extends string>(x: unknown, list: readonly T[]): T | undefined => (typeof x === "string" && (list as readonly string[]).includes(x) ? (x as T) : undefined);
const arr = (x: unknown, max: number): unknown[] => (Array.isArray(x) ? x.slice(0, max) : []);
const HEX = /^#[0-9a-fA-F]{3,8}$/;

export type ManualContext = {
  userId: string;
  /** Where library sound effects are served from (EPOCH_API_URL); without it, cues fall back to synthesized sounds. */
  sfxBase?: string;
};

/** The customer's own stored file behind a browser URL (/api/claude/asset?key=…), or null. */
function assetKey(url: string): string | null {
  const m = /^\/api\/claude\/asset\?key=([^&#]+)$/.exec(url);
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]);
  } catch {
    return null;
  }
}

/** Their b-roll's number behind a browser URL (/api/claude/footage?jobId=…&broll=n), or null. */
function brollNumber(url: string): number | null {
  const m = /^\/api\/claude\/footage\?jobId=[A-Za-z0-9_-]{1,64}&broll=(\d{1,2})$/.exec(url);
  return m ? Number(m[1]) : null;
}

function allowedHttps(url: string, known: Set<string>): boolean {
  if (!url.startsWith("https://") || url.length > 2_000) return false;
  if (known.has(url)) return true;
  try {
    const host = new URL(url).hostname.toLowerCase();
    return MEDIA_HOSTS.some((re) => re.test(host));
  } catch {
    return false;
  }
}

function cleanMedia(raw: unknown, ctx: ManualContext, known: Set<string>, baseByUrl: Map<string, SceneMedia>): SceneMedia | undefined {
  if (!isObj(raw)) return undefined;
  const kind = oneOf(raw.kind, ["video", "photo", "logo"] as const);
  if (!kind) return undefined;
  const url = str(raw.url, 2_000);
  const credit = str(raw.credit, 200) || "Stock media";
  const color = typeof raw.color === "string" && HEX.test(raw.color) ? raw.color : undefined;
  // The server's own media for this plan, by its browser URL: exactly as the server made it.
  const own = baseByUrl.get(url);
  if (own) return { ...own, kind };
  const key = assetKey(url) ?? (typeof raw.key === "string" ? raw.key : null);
  if (key) return isOwnAttachmentKey(key, ctx.userId) ? { kind, url: "", key, credit, ...(color ? { color } : {}) } : undefined;
  const n = brollNumber(url);
  if (n !== null) return { kind: "video", url: brollUrl(n), credit: "Your footage" };
  if (allowedHttps(url, known)) return { kind, url, credit, ...(color ? { color } : {}) };
  return undefined;
}

/** The browser URL the preview route gives a server media item (see /api/claude/preview), for matching it back. */
function browserUrlOf(m: SceneMedia, brollJobId: string | null): string[] {
  const urls = [m.url];
  // an AI image the preview served through Era's media proxy (/api/media/image)
  const proxied = browserMediaUrl(m.url);
  if (proxied !== m.url) urls.push(proxied);
  if (m.key) urls.push(`/api/claude/asset?key=${encodeURIComponent(m.key)}`);
  const b = /^era-media:broll\/(\d{1,2})$/.exec(m.url);
  if (b && brollJobId) urls.push(`/api/claude/footage?jobId=${encodeURIComponent(brollJobId)}&broll=${b[1]}`);
  return urls.filter(Boolean);
}

/**
 * The spec to render for a hand edit: `raw` is what the editor sent, `base` the server's spec for the plan the edit
 * started from (with media found). Throws ManualSpecError when the edit can't be rendered.
 */
export function buildManualSpec(raw: unknown, base: RenderSpec, ctx: ManualContext, brollJobId: string | null = null): RenderSpec {
  if (!isObj(raw)) throw new ManualSpecError("The edit is empty.");
  const fps = base.fps;
  const aspect = oneOf(raw.aspect, Object.keys(ASPECTS) as RenderSpec["aspect"][]) ?? base.aspect;
  const [width, height] = ASPECTS[aspect];
  const sources = Math.max(1, base.sources ?? 1);

  const segments: RenderSegment[] = base.hasFootage
    ? arr(raw.segments, 1_000).filter(isObj).map((s) => {
        const seg: RenderSegment = {
          srcIn: num(s.srcIn, 0, 24 * 3600, 0),
          srcOut: 0,
          frames: Math.round(num(s.frames, 1, fps * 3600, fps)),
          startFrame: 0,
          zoom: num(s.zoom, 1, 2.5, 1),
        };
        const src = Math.round(num(s.src, 0, sources - 1, 0));
        if (src > 0) seg.src = src;
        const speed = num(s.speed, 0.25, 4, 1);
        if (speed !== 1) seg.speed = speed;
        const look = oneOf(s.look, SEGMENT_LOOKS);
        if (look) seg.look = look;
        const volume = num(s.volume, 0, 2, 1);
        if (volume !== 1) seg.volume = volume;
        return seg;
      })
    : [];
  if (base.hasFootage && !segments.length) throw new ManualSpecError("The edit has no footage left. Keep at least one clip.");

  const captions: RenderCaption[] = arr(raw.captions, 3_000).filter(isObj).map((c) => {
    const start = num(c.start, 0, 24 * 3600, 0);
    const end = num(c.end, start, 24 * 3600, start + 1);
    const text = str(c.text, 200).trim();
    const words = arr(c.words, 80).filter(isObj).map((w) => ({ text: str(w.text, 60), start: num(w.start, start, end, start), end: num(w.end, start, end, end) })).filter((w) => w.text);
    return { start, end, text, style: oneOf(c.style, CAPTION_STYLES) ?? "clean_pop", words, ...(typeof c.accent === "string" && HEX.test(c.accent) ? { accent: c.accent } : {}) };
  }).filter((c) => c.text && c.end > c.start);
  // Kinetic captions are beats, in order: each one's place picks its look.
  captions.filter((c) => c.style === "kinetic").sort((a, b) => a.start - b.start).forEach((c, beat) => { c.beat = beat; });

  const known = new Set<string>();
  const baseByUrl = new Map<string, SceneMedia>();
  for (const s of base.scenes) {
    if (!s.media) continue;
    for (const u of browserUrlOf(s.media, brollJobId)) {
      baseByUrl.set(u, s.media);
      if (u.startsWith("https://")) known.add(u);
    }
  }
  const fallbackPalette = base.scenes[0]?.palette ?? { bg: "#0b0b0f", fg: "#ffffff", accent: "#7c5cff" };
  const scenes: RenderScene[] = arr(raw.scenes, 500).filter(isObj).map((s) => {
    const start = num(s.start, 0, 24 * 3600, 0);
    const end = num(s.end, start, 24 * 3600, start + 1);
    const p = isObj(s.palette) ? s.palette : {};
    const palette = {
      bg: typeof p.bg === "string" && HEX.test(p.bg) ? p.bg : fallbackPalette.bg,
      fg: typeof p.fg === "string" && HEX.test(p.fg) ? p.fg : fallbackPalette.fg,
      accent: typeof p.accent === "string" && HEX.test(p.accent) ? p.accent : fallbackPalette.accent,
    };
    const scene: RenderScene = {
      start, end,
      type: oneOf(s.type, ["graphic", "text", "broll"] as const) ?? "text",
      keywords: arr(s.keywords, 8).map((k) => str(k, 60).trim()).filter(Boolean),
      icons: arr(s.icons, 6).map((i) => oneOf(i, ICONS)).filter((i): i is SceneIcon => Boolean(i)),
      palette,
      transition: s.transition === true,
      fullFrame: s.fullFrame === true,
      detail: str(s.detail, 300),
    };
    const tt = oneOf(s.transitionType, TRANSITION_TYPES);
    if (tt) scene.transitionType = tt;
    const pr = oneOf(s.primitive, PRIMITIVES);
    if (pr) scene.primitive = pr;
    const cm = oneOf(s.cameraMove, CAMERA);
    if (cm) scene.cameraMove = cm;
    const vfx = oneOf(s.vfx, VFX);
    if (vfx) scene.vfx = vfx;
    if (isObj(s.want)) {
      const kind = oneOf(s.want.kind, ["video", "photo", "logo"] as const);
      const query = str(s.want.query, 100).trim();
      if (kind && query) scene.want = { kind, query };
    }
    const media = cleanMedia(s.media, ctx, known, baseByUrl);
    if (media) scene.media = media;
    // One of the 76 motion templates: a known id and only the props it has (lib/engines/kit.ts). Always full frame.
    const tpl = cleanTemplate(s.template);
    if (tpl) { scene.template = tpl; scene.fullFrame = true; }
    return scene;
  }).filter((s) => s.end > s.start);

  const zooms: RenderZoom[] = arr(raw.zooms, 500).filter(isObj).map((z) => {
    const start = num(z.start, 0, 24 * 3600, 0);
    return { start, end: num(z.end, start, 24 * 3600, start), scale: num(z.scale, 1, 2.5, 1) };
  }).filter((z) => z.end > z.start);

  const byId = new Map(SFX_SOUNDS.map((s) => [s.id, s]));
  const sfx: RenderCue[] = arr(raw.sfx, 400).filter(isObj).flatMap((c): RenderCue[] => {
    const at = num(c.at, 0, 24 * 3600, -1);
    if (at < 0) return [];
    const gain = num(c.gain, -24, 12, 0);
    const lib = typeof c.id === "string" ? byId.get(c.id) : undefined;
    const sound = lib ? fallbackSound(lib.category) : oneOf(c.sound, ["whoosh", "hit", "pop"] as const);
    if (!sound) return [];
    const cue: RenderCue = { at, sound };
    if (lib && ctx.sfxBase) {
      cue.id = lib.id;
      cue.url = sfxUrl(ctx.sfxBase, lib);
    }
    if (gain !== 0) cue.gain = gain;
    return [cue];
  });

  const transitions: RenderCutTransition[] = arr(raw.transitions, 300).filter(isObj).flatMap((t): RenderCutTransition[] => {
    const kind = oneOf(t.kind, CUT_TRANSITIONS);
    const at = num(t.at, 0, 24 * 3600, -1);
    return kind && at > 0 ? [{ at, kind }] : [];
  });

  const rawMusic = isObj(raw.music) ? raw.music : null;
  const music = base.music && rawMusic ? { ...base.music, volume: num(rawMusic.volume, 0, 2, 1) } : undefined;
  const voiceover = base.voiceover && isObj(raw.voiceover) ? base.voiceover : undefined;

  const spec: RenderSpec = {
    version: 1,
    title: str(raw.title, 120) || base.title,
    kind: base.kind,
    aspect, width, height, fps,
    durationInFrames: base.hasFootage ? 1 : Math.round(num(raw.durationInFrames, fps, fps * 600, base.durationInFrames)),
    duration: 0,
    hasFootage: base.hasFootage,
    ...(base.sources && base.sources > 1 ? { sources: base.sources } : {}),
    segments,
    captions,
    scenes,
    zooms,
    sfx,
    ...(music ? { music } : {}),
    ...(voiceover ? { voiceover } : {}),
    ...(transitions.length ? { transitions } : {}),
    safe: base.safe,
    language: base.language,
    // An editing archetype the customer picked: one of the ten ids, nothing else.
    ...(isArchetypeId(raw.archetype) ? { archetype: raw.archetype } : {}),
    // A colour look over the whole cut: one of the LUT looks, nothing else.
    ...(isObj(raw.grade) && (COLOR_LOOKS as readonly unknown[]).includes(raw.grade.look) ? { grade: { look: raw.grade.look as ColorLook } } : {}),
  };
  return normalize(spec);
}

/** Size check before an edit is stored with its job. */
export function manualSpecTooBig(raw: unknown): boolean {
  try {
    return JSON.stringify(raw).length > MAX_MANUAL_SPEC_BYTES;
  } catch {
    return true;
  }
}
