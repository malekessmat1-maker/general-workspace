import { z } from "zod";
import type { LaunchSceneKind, LaunchSpec } from "../../../sandbox/render/src/types.ts";

/**
 * Launch films (a promo made entirely of motion templates): Epoch plans them from a prompt (POST /v1/launch/plan);
 * Era checks the plan's `launch` block here before it renders, so whatever comes in, the renderer only ever sees
 * known scene kinds, bounded text, valid colours and times inside the film.
 */

export const LAUNCH_SCENE_KINDS = [
  "kinetic_title", "word_stack", "type_on", "split_reveal", "glitch_title", "marquee", "spotlight",
  "big_number", "stat_counter", "chart_bars", "chart_line", "countdown",
  "feature_card", "feature_grid", "checklist", "comparison", "timeline_steps", "problem_cross",
  "ui_zoom", "ui_dashboard", "browser_mockup", "phone_mockup", "chat_bubbles", "terminal",
  "logo_build", "logo_end", "testimonial", "badge_burst", "cta",
  "word_slam", "hud_status", "grid_tunnel", "strobe_words", "token_swap",
  "keynote_stage", "glass_slab", "statement", "bento_grid", "two_sizes", "availability", "one_more_thing",
  "hourglass", "count_hits", "blackout", "serif_statement", "value_triptych",
  "editor_timeline", "layers_explode", "before_after", "waveform_collapse", "prompt_generate",
  "logo_lockup", "url_endcard",
] as const satisfies readonly LaunchSceneKind[];

/** The launch styles a customer can pick (Epoch's src/epoch/launch/planner.py STYLES). */
export const LAUNCH_STYLES = [
  { id: "product_launch", label: "Product launch", about: "Hook, problem, reveal, the product in use, features, call to action." },
  { id: "kinetic_reel", label: "Kinetic reel", about: "Brutalist kinetic type on the beat. Music and sound design only." },
  { id: "keynote", label: "Keynote launch", about: "A big-stage keynote: the stage, a glass product hero, a bento grid, one more thing." },
  { id: "hook_3s", label: "Three-second hook", about: "A cinematic teaser: an hourglass of frames, One. Two. Three. Gone." },
  { id: "logo_sting", label: "Logo sting", about: "A short wordless brand sting: the mark blooms, the wordmark reveals." },
  { id: "brand_film", label: "Brand film", about: "A slow, editorial film about trust: serif statements and your values." },
  { id: "making_of", label: "Making-of", about: "How it's made: the timeline, the layers, before and after." },
] as const;
export type LaunchStyleId = (typeof LAUNCH_STYLES)[number]["id"];

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const text = (max: number) => z.string().trim().max(max * 4).transform((s) => s.slice(0, max));
const url = z.string().trim().max(2_000).refine((u) => /^(https:\/\/|file:\/\/)/.test(u), "https or file URL");
const time = z.number().finite().min(0).max(600);

const sceneSchema = z.object({
  kind: z.enum(LAUNCH_SCENE_KINDS),
  start: time,
  end: time,
  title: text(160).optional(),
  subtitle: text(160).optional(),
  items: z.array(text(80)).max(10).optional(),
  value: z.number().finite().min(-1e12).max(1e12).optional(),
  values: z.array(z.number().finite().min(-1e12).max(1e12)).max(16).optional(),
  prefix: text(4).optional(),
  suffix: text(6).optional(),
  units: z.array(text(6)).max(16).optional(),
  image: url.optional().catch(undefined),
  video: url.optional().catch(undefined),
  enter: z.enum(["cut", "whip", "zoom", "flash", "wipe", "glitch", "dip", "slide_up"]).optional().catch(undefined),
  camera: z.enum(["none", "push", "pull", "pan_left", "pan_right", "orbit", "drift"]).optional().catch(undefined),
  bg: z.enum(["dark", "light", "accent"]).optional().catch(undefined),
  say: text(190).optional(),
});

export const launchSchema = z.object({
  version: z.literal(1).default(1),
  style: text(40).optional(),
  // The film's language (its scaffolding and voiceover) and, for Arabic, right-to-left layout.
  lang: z.enum(["en", "ar", "es", "fr", "de", "it", "pt", "ru", "ja", "ko", "zh"]).optional().catch(undefined),
  dir: z.enum(["ltr", "rtl"]).optional().catch(undefined),
  brand: z.object({
    name: text(40).default("Your product"),
    tagline: text(90).optional(),
    logo: url.optional().catch(undefined),
    domain: text(60).optional(),
    colors: z.object({ bg: hex, fg: hex, accent: hex, accent2: hex, muted: hex.or(z.string().regex(/^rgba?\([\d.,\s]+\)$/)) }),
    font: z.enum(["inter", "anton", "montserrat", "archivo", "serif"]).catch("inter"),
  }),
  look: z.object({
    grain: z.number().min(0).max(2).catch(0.6),
    glow: z.number().min(0).max(2).catch(0.8),
    vignette: z.number().min(0).max(2).catch(0.6),
    grid: z.boolean().catch(false),
    theme: z.enum(["dark", "light"]).catch("dark"),
    letterbox: z.boolean().optional().catch(undefined),
  }),
  bpm: z.number().min(40).max(220).catch(120),
  beat0: z.number().min(0).max(10).catch(0),
  scenes: z.array(sceneSchema.catch(null as never)).min(1).max(60),
});

/** A plan's launch block made safe to draw: unknown scenes dropped, scenes clipped to [0, duration], in order. */
export function parseLaunch(raw: unknown, duration: number): LaunchSpec | null {
  const parsed = launchSchema.safeParse(raw);
  if (!parsed.success) return null;
  const l = parsed.data;
  const scenes = l.scenes
    .filter((s): s is z.infer<typeof sceneSchema> => Boolean(s))
    .map((s) => ({ ...s, start: Math.max(0, Math.min(duration, s.start)), end: Math.max(0, Math.min(duration, s.end)) }))
    .filter((s) => s.end - s.start >= 0.1)
    .sort((a, b) => a.start - b.start);
  if (!scenes.length) return null;
  return { ...l, scenes } as LaunchSpec;
}

/** The film's length: where its last scene ends. */
export function launchDuration(raw: unknown): number | null {
  if (!raw || typeof raw !== "object" || !Array.isArray((raw as { scenes?: unknown }).scenes)) return null;
  const ends = ((raw as { scenes: { end?: unknown }[] }).scenes).map((s) => (typeof s?.end === "number" ? s.end : 0));
  const d = Math.max(0, ...ends);
  return d > 0 ? d : null;
}

/** Whether a chat prompt asks for a launch / promo film made from motion (not an edit of uploaded footage). */
/** The same ask in Era's other languages (no word boundaries: Japanese, Korean and Chinese don't space words). */
const LAUNCH_ELSEWHERE =
  /ローンチ(?:動画|映像|ビデオ)|(?:プロモーション|プロモ|紹介|発表|告知|PR)(?:動画|映像|ビデオ)|(?:런칭|론칭|출시|홍보|프로모션?|소개)\s*(?:영상|비디오)|(?:发布|發布|宣传|宣傳|推广|推廣|产品|產品)(?:视频|視頻|片)|宣传片|宣傳片|(?:فيديو|مقطع)\s+(?:إطلاق|ترويجي|تشويقي|دعائي|إعلاني)|إعلان\s+(?:ترويجي|إطلاق)|v[ií]deo\s+(?:de\s+)?(?:lanzamiento|lançamento|promocional|di\s+lancio|promozionale)|vid[ée]o\s+(?:de\s+lancement|promotionnelle|promo)|(?:launch|produkt|werbe|promo)-?video|видео[-\s]+(?:запуска|презентаци[яи])|промо[-\s]*(?:ролик|видео)|рекламн\S*\s+ролик/i;

export function isLaunchRequest(prompt: string): boolean {
  if (LAUNCH_ELSEWHERE.test(prompt)) return true;
  return /\b(launch|promo|promotional|product)\s+(video|film|trailer|reel|teaser|ad)\b|\b(logo sting|brand film|keynote(?:[- ]style)?\s+(?:video|launch)|making[- ]of (?:video|film)|kinetic (?:type|typography)?\s*reel|hype reel|announcement video)\b/i.test(prompt);
}
