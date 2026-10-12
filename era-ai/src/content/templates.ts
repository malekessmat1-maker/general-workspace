import type { MotionTypeId } from "@/content/motion";
import { legacyMotionStyleIds } from "@/content/legacyTemplateIds";

/**
 * Era's template library. A template is a complete starting composition for an
 * edit: layout, type treatment and motion. Every entry here is a genuinely
 * different composition — recolouring or re-wording a layout does not make a
 * new template, and `tests/templates.test.ts` enforces that through
 * `composition` keys.
 *
 * Two kinds of preview:
 * - "footage": a sample edit on licensed stock footage (Mixkit), with Era's
 *   graphics on top. Files in /public/samples or /public/media.
 * - "graphic": a code-drawn full-motion scene (Type 2), rendered live.
 *
 * Names, brands and numbers inside previews are placeholders.
 */

export type SceneKind =
  | "kinetic-swap" | "kinetic-stack" | "marquee" | "bar-chart" | "line-chart" | "donut"
  | "phone-ui" | "product-spin" | "map-route" | "lower-third" | "logo-sting" | "shape-wipe"
  | "geo-grid" | "countdown" | "sale-burst" | "versus" | "breaking" | "collage"
  | "character" | "blob-3d" | "title-card" | "caption-hook" | "before-after" | "waveform"
  | "building" | "money" | "lyric" | "ui-cursor" | "scoreboard" | "whiteboard" | "steps" | "splash";

/** bg, ink, accent, second accent. */
export type SceneColors = readonly [string, string, string, string];

/** `v` names the layout variant of a scene kind; kind + variant is the composition. */
export type SceneSpec = { kind: SceneKind; c: SceneColors; t?: readonly string[]; v?: string };

export type TemplateCategoryId =
  | "creators" | "podcasts" | "education" | "ads" | "beauty" | "fashion" | "food" | "sports"
  | "tech" | "finance" | "corporate" | "events" | "news" | "music" | "gaming" | "film" | "travel" | "brand";

export type TemplateCategory = { id: TemplateCategoryId; name: string; group: "Creators" | "Brands" | "Business" | "Media"; blurb: string };

export const templateCategories: readonly TemplateCategory[] = [
  { id: "creators", name: "Creators & YouTube", group: "Creators", blurb: "Talking heads, vlogs, hooks and channel packaging." },
  { id: "podcasts", name: "Podcasts", group: "Creators", blurb: "Clips cut for short-form, audiograms and split-screens." },
  { id: "education", name: "Education", group: "Creators", blurb: "Explainers with diagrams, steps and key terms." },
  { id: "ads", name: "Ads & products", group: "Brands", blurb: "Performance ads and product launches." },
  { id: "beauty", name: "Beauty & skincare", group: "Brands", blurb: "Routines, ingredients and before/after reveals." },
  { id: "fashion", name: "Fashion & retail", group: "Brands", blurb: "Try-ons, drops and editorial type." },
  { id: "food", name: "Food & drink", group: "Brands", blurb: "Recipes and menu moments." },
  { id: "sports", name: "Sports & fitness", group: "Media", blurb: "Match-day graphics, promos and scores." },
  { id: "tech", name: "Apps & SaaS", group: "Business", blurb: "Product walkthroughs and launch films." },
  { id: "finance", name: "Finance", group: "Business", blurb: "Charts, counters and money explainers." },
  { id: "corporate", name: "Corporate & B2B", group: "Business", blurb: "Brand films, speakers and statements." },
  { id: "events", name: "Events & launches", group: "Business", blurb: "Countdowns, save-the-dates and summit promos." },
  { id: "news", name: "News", group: "Media", blurb: "Breaking packages and headline collages." },
  { id: "music", name: "Music", group: "Media", blurb: "Music videos, lyrics and release promos." },
  { id: "gaming", name: "Gaming & streaming", group: "Media", blurb: "Stream highlights, intros and versus screens." },
  { id: "film", name: "Film & documentary", group: "Media", blurb: "Title cards and historical maps." },
  { id: "travel", name: "Travel & places", group: "Media", blurb: "Diaries, routes and city edits." },
  { id: "brand", name: "Brand & abstract", group: "Business", blurb: "Logo stings, transitions and looping backgrounds." },
];

type Base = {
  id: string;
  name: string;
  category: TemplateCategoryId;
  /** What you see in the preview, in plain words. */
  description: string;
  /** Motion types this template demonstrates. */
  types: readonly MotionTypeId[];
  /** Unique per template: two templates with the same composition are duplicates. */
  composition: string;
};

export type FootageTemplate = Base & {
  media: "footage";
  src: string;
  poster: string;
  /** Sample made without footage (motion graphics only). */
  motionOnly?: boolean;
  /** Graphics are drawn live over the footage by a composition component instead of baked into the file. */
  live?: "podcast";
};
export type GraphicTemplate = Base & { media: "graphic"; scene: SceneSpec };
export type Template = FootageTemplate | GraphicTemplate;

const footage = (
  id: string,
  sample: string,
  category: TemplateCategoryId,
  type: MotionTypeId,
  name: string,
  description: string,
  motionOnly = false,
): FootageTemplate => ({
  id,
  name,
  category,
  description,
  types: [type],
  composition: `footage:${sample}`,
  media: "footage",
  src: `/samples/${sample}.mp4`,
  poster: `/samples/${sample}.jpg`,
  ...(motionOnly ? { motionOnly } : null),
});

const graphic = (id: string, category: TemplateCategoryId, name: string, description: string, scene: SceneSpec): GraphicTemplate => ({
  id,
  name,
  category,
  description,
  types: ["type2"],
  composition: `${scene.kind}:${scene.v ?? "default"}`,
  media: "graphic",
  scene,
});

export const templates: readonly Template[] = [
  /* ── Creators ─────────────────────────────────────────────────────────── */
  footage("creator-talking-head", "pop", "creators", "type1", "Talking head", "Face-tracked emoji, name tag, a “3 HABITS” sticker, a live like counter and a follow tap."),
  footage("daily-vlog", "vlog", "creators", "type1", "Daily vlog", "Hand-drawn day title, outlined captions on jump cuts, stickers, a map pin and a chapter bar."),
  footage("video-essay-set", "essay", "creators", "type3", "Video essay set", "Presenter keyed onto a designed set, the title standing behind him, notifications sliding in."),
  graphic("hook-progress", "creators", "Hook with progress bar", "A two-line hook lands under a red alert badge while a progress bar fills across the top.", {
    kind: "caption-hook", c: ["#151715", "#F5F2EA", "#DAC898", "#C2410C"], t: ["Wait for", "the end"],
  }),

  /* ── Podcasts ─────────────────────────────────────────────────────────── */
  {
    id: "podcast-studio-cut",
    name: "Studio podcast cut",
    category: "podcasts",
    description: "Four-angle studio cut with an episode badge, guest lower third, keyword pop, stat card and word-by-word captions.",
    types: ["type1"],
    composition: "footage:podcast-studio",
    media: "footage",
    src: "/media/podcast-edit.mp4",
    poster: "/media/podcast-edit.jpg",
    live: "podcast",
  },
  footage("podcast-quote-short", "podc", "podcasts", "type1", "Quote short", "Bold word-by-word captions with the key word boxed, a guest tag and a live waveform."),
  footage("podcast-split", "split", "podcasts", "type3", "Split-screen conversation", "Host and guest stacked, “MONEY” behind the host, tracked name labels and a waveform divider."),
  graphic("audiogram", "podcasts", "Audiogram", "A round show badge pulses over a live waveform with the episode title.", {
    kind: "waveform", c: ["#1F2A24", "#F5F2EA", "#DAC898", "#2F4A3C"], t: ["The Long Game"],
  }),

  /* ── Education ────────────────────────────────────────────────────────── */
  footage("explainer-diagram", "teach", "education", "type1", "Explainer with diagram", "“Why is the sky blue?” — captions, an animated light-scattering diagram and a key-term card."),
  footage("health-explainer", "doc", "education", "type1", "Expert explainer", "Caption-box title, verified name tag, numbered tip cards and a sleep stat ring."),
  footage("study-with-me", "study", "education", "type3", "Study session", "Title behind the student, a focus timer counting down and a to-do list ticking off."),

  /* ── Ads & products ───────────────────────────────────────────────────── */
  footage("headphones-ad", "walk", "ads", "type3", "Product walk-by ad", "“LOUDER” behind a walking subject, sound rings from the headphones and spec chips that follow him."),
  footage("delivery-brand", "parcel", "ads", "type2", "Delivery promise", "Kinetic headline, warehouse footage with live tracking, then a van driving the route on a map."),
  graphic("offer-burst", "ads", "Offer burst", "A starburst slams in behind the offer, the call to action lands beneath it.", {
    kind: "sale-burst", c: ["#233D32", "#F5F2EA", "#DAC898", "#1A2E25"], t: ["20% OFF", "this week only"],
  }),

  /* ── Beauty ───────────────────────────────────────────────────────────── */
  footage("skincare-routine", "skin", "beauty", "type1", "Skincare routine", "Step cards with each product, ingredient chips, an emoji beside her face and a shop card."),
  graphic("before-after", "beauty", "Before / after", "A soft wipe reveals the “after” frame, with a label riding the split line.", {
    kind: "before-after", c: ["#E9DFD3", "#2A211B", "#C8927A", "#8E6A58"], t: ["before", "after"],
  }),
  graphic("ingredient-steps", "beauty", "Ingredient list", "Three ingredients appear one by one on a thin line, each numbered.", {
    kind: "steps", c: ["#F4EEE6", "#2D241D", "#9A6B4F", "#E6DACB"], t: ["Niacinamide", "Zinc", "Aloe"],
  }),
  graphic("split-launch-title", "beauty", "Split-frame launch", "A colour panel slides across half the frame and the product name settles beside it.", {
    kind: "title-card", v: "split", c: ["#3B2F2A", "#F7EDE6", "#C98F7A", "#5A463D"], t: ["Velvet Serum", "new formula"],
  }),

  /* ── Fashion ──────────────────────────────────────────────────────────── */
  footage("fashion-try-on", "shop", "fashion", "type1", "Try-on ad", "A price tag pinned to the outfit, star rating, a −30% burst, the price drop and a shop-now tap."),
  graphic("outline-type-stack", "fashion", "Outline type stack", "One word repeats in outline rows that slide against each other; the middle row fills solid.", {
    kind: "kinetic-stack", v: "rows", c: ["#EDE7DD", "#1E1E1C", "#1E1E1C", "#D2CBBE"], t: ["SEASON"],
  }),

  /* ── Food ─────────────────────────────────────────────────────────────── */
  footage("recipe-brand", "food", "food", "type2", "Recipe film", "Ingredient labels on real footage, a running timer, a calorie ring and a recipe end card."),

  /* ── Sports & fitness ─────────────────────────────────────────────────── */
  footage("fitness-promo", "sport", "sports", "type2", "Training promo", "“NO DAYS OFF.” slams, punch-in cuts, stat bars and a 3-2-1-GO countdown."),
  graphic("scoreboard", "sports", "Scoreboard", "Score and match line slam in on a bold field, the scorer’s moment held for a beat.", {
    kind: "scoreboard", c: ["#14281F", "#F5F2EA", "#DAC898", "#1D3A2D"], t: ["GOAL!", "2 – 1"],
  }),
  graphic("tilted-type-wall", "sports", "Tilted type wall", "A tilted wall of outlined words sweeps across; one row fills with colour.", {
    kind: "kinetic-stack", v: "tilt", c: ["#111311", "#F5F2EA", "#E4572E", "#262A26"], t: ["MATCH DAY"],
  }),
  graphic("match-title-slashes", "sports", "Match-day title", "Diagonal slashes cut in, then the fixture title fades up in italics.", {
    kind: "title-card", v: "slashes", c: ["#1B2430", "#F5F2EA", "#E4572E", "#2A3644"], t: ["Derby Day", "kick-off 19:30"],
  }),

  /* ── Apps & SaaS ──────────────────────────────────────────────────────── */
  footage("app-launch", "app", "tech", "type2", "App launch", "Typed title, a 3D phone with a live chart, feature chips and an app-icon end card.", true),
  footage("software-launch", "pres", "tech", "type2", "Software launch", "Kinetic intro, a footage card, KPI tiles counting up, a chart drawing on and a logo end card."),
  graphic("phone-chat", "tech", "Phone chat demo", "A phone floats in and a conversation builds bubble by bubble.", {
    kind: "phone-ui", v: "chat", c: ["#EEF0EC", "#171B18", "#233D32", "#FFFFFF"], t: ["Support"],
  }),
  graphic("cursor-walkthrough", "tech", "Cursor walkthrough", "A cursor glides to a button and clicks; the panel responds.", {
    kind: "ui-cursor", c: ["#1D2420", "#EEF0EC", "#DAC898", "#2A332D"], t: ["Hello, Sam"],
  }),

  /* ── Finance ──────────────────────────────────────────────────────────── */
  footage("finance-explainer", "compound", "finance", "type2", "Money explainer", "Coins, a compound-interest chart with real maths, and an end slate — no footage.", true),
  graphic("growth-bars", "finance", "Growth bars", "Bars rise in sequence and the headline figure lands above them.", {
    kind: "bar-chart", c: ["#F5F2EA", "#171B18", "#233D32", "#D8D1C2"], t: ["+48%", "growth this year"],
  }),
  graphic("portfolio-line", "finance", "Portfolio line", "A line chart draws itself and the percentage change counts up.", {
    kind: "line-chart", c: ["#13201A", "#EEF2EC", "#8FD1A8", "#21352B"], t: ["+13.5%", "12-month return"],
  }),
  graphic("big-number", "finance", "Big number counter", "A single figure rolls up full-screen with a short label.", {
    kind: "money", c: ["#171B18", "#F5F2EA", "#DAC898", "#232923"], t: ["$1,000,000", "raised this year"],
  }),

  /* ── Corporate ────────────────────────────────────────────────────────── */
  footage("brand-film", "fm", "corporate", "type2", "Brand film", "Kinetic headline over footage, an iris transition, animated results and a logo reveal."),
  graphic("word-swap", "corporate", "Word swap headline", "Big words swap on the beat inside one line, with an underline that stays put.", {
    kind: "kinetic-swap", c: ["#F5F2EA", "#171B18", "#233D32", "#DCD5C8"], t: ["Plan", "Build", "Launch"],
  }),
  graphic("speaker-lower-third", "corporate", "Speaker lower third", "A clean name card slides in at the bottom of the frame and out again.", {
    kind: "lower-third", c: ["#20251F", "#F5F2EA", "#DAC898", "#151915"], t: ["Amira Haddad", "Head of Operations"],
  }),
  graphic("share-donut", "corporate", "Share donut", "A donut chart sweeps to its value with the percentage in the centre.", {
    kind: "donut", c: ["#EEF0EC", "#171B18", "#233D32", "#C9D3CC"], t: ["72%", "of clients renew"],
  }),

  /* ── Events ───────────────────────────────────────────────────────────── */
  graphic("countdown", "events", "Countdown", "Numbers tick down inside a ring until the launch moment.", {
    kind: "countdown", c: ["#171B18", "#F5F2EA", "#DAC898", "#2A302B"], t: ["3", "2", "1", "doors open"],
  }),
  graphic("summit-marquee", "events", "Summit marquee", "Giant words race across the frame in opposite directions.", {
    kind: "marquee", c: ["#101310", "#F5F2EA", "#DAC898", "#1E231F"], t: ["SUMMIT", "2026"],
  }),
  graphic("save-the-date", "events", "Save the date", "The event name stacks word by word, with the date set in mono beneath.", {
    kind: "title-card", v: "stacked", c: ["#2C2A24", "#F5F2EA", "#DAC898", "#45413A"], t: ["Night of Design", "26 · 04 · 2026"],
  }),
  graphic("vertical-poster", "events", "Vertical poster scroll", "Columns of vertical type scroll up and down; one column is solid.", {
    kind: "kinetic-stack", v: "vertical", c: ["#E4572E", "#1B120E", "#1B120E", "#F08A65"], t: ["LIVE"],
  }),

  /* ── News ─────────────────────────────────────────────────────────────── */
  graphic("breaking-package", "news", "Breaking package", "Orbiting rings, a breaking banner and a running ticker along the bottom.", {
    kind: "breaking", c: ["#0E1A2B", "#F5F2EA", "#C8102E", "#1C3150"], t: ["BREAKING NEWS", "Markets steady as rates hold"],
  }),
  graphic("headline-collage", "news", "Headline collage", "A newspaper page drops in and the headline is set in cut-out letters.", {
    kind: "collage", v: "newspaper", c: ["#E9E6DE", "#151515", "#B91C1C", "#CFC9BC"], t: ["WHO OWNS IT?"],
  }),

  /* ── Music ────────────────────────────────────────────────────────────── */
  footage("music-video", "dance", "music", "type3", "Music video", "A text wall behind the dancer, a neon outline on the beat, an RGB glitch and a “NEW DROP” stamp."),
  graphic("lyric-ring", "music", "Lyric ring", "Lyric words rotate around a ring, one line at a time.", {
    kind: "lyric", c: ["#0F1412", "#F5F2EA", "#DAC898", "#1F2622"], t: ["KNOCK", "KNOCK", "WHO’S", "THERE"],
  }),
  graphic("release-stack", "music", "Release stack", "The release title repeats, centred, sliding row against row.", {
    kind: "kinetic-stack", v: "center", c: ["#1B1630", "#F2EEFF", "#C9B8FF", "#2C2550"], t: ["OUT NOW"],
  }),

  /* ── Gaming ───────────────────────────────────────────────────────────── */
  footage("stream-highlight", "stream", "gaming", "type1", "Stream highlight", "Live viewer count, a sub alert, stacking chat, a “CLUTCH!” slam and a goal bar with confetti."),
  footage("channel-intro", "intro", "gaming", "type2", "Channel intro", "Pixel logo build, a glitch title, a new-episode card and a subscribe tap — no footage.", true),
  graphic("versus", "gaming", "Versus screen", "Two sides slide in from opposite edges and the VS mark slams between them.", {
    kind: "versus", c: ["#0D0F14", "#F5F2EA", "#3B82F6", "#E4572E"], t: ["TEAM A", "TEAM B"],
  }),

  /* ── Film & documentary ───────────────────────────────────────────────── */
  footage("history-map", "silk", "film", "type2", "History map", "The Silk Road drawing across a parchment map, city by city, with dates.", true),
  graphic("film-title", "film", "Film title", "Letterboxed frame, wide-tracked title fading up over a warm grade.", {
    kind: "title-card", v: "center", c: ["#2B2620", "#F5EDE0", "#DAC898", "#463D32"], t: ["NORTHBOUND", "a film by J. Rivera"],
  }),
  graphic("lower-left-title", "film", "Chapter title", "A chapter title rises in the lower left with a rule drawing beneath it.", {
    kind: "title-card", v: "lower-left", c: ["#1F2A26", "#F5F2EA", "#DAC898", "#2E3D37"], t: ["Chapter Two", "the crossing"],
  }),

  /* ── Travel ───────────────────────────────────────────────────────────── */
  footage("travel-diary", "roof", "travel", "type1", "Travel diary", "Location pin, a POV caption, the weather, a budget counting up and a walking-route map."),
  footage("city-guide-app", "tokyo", "travel", "type2", "City guide promo", "“48h in Tokyo” over real night streets, a phone itinerary with a route and an app end card."),
  footage("city-creator", "hyb", "travel", "type3", "City creator", "“LISBON” behind her in every frame, a tracked name label, a route map and a flash-freeze."),
  graphic("route-map", "travel", "Route map", "A route draws itself between two pins on a soft relief map.", {
    kind: "map-route", v: "0", c: ["#E9E4D8", "#1F2937", "#233D32", "#C9D8C5"], t: ["Lisbon", "Porto"],
  }),

  /* ── Brand & abstract ─────────────────────────────────────────────────── */
  graphic("logo-sting", "brand", "Logo sting", "Your mark draws itself, glows once and settles with the name beneath.", {
    kind: "logo-sting", c: ["#111411", "#F5F2EA", "#DAC898", "#2A2A22"], t: ["northwind"],
  }),
  graphic("colour-block-wipe", "brand", "Colour-block transition", "Angled colour panels sweep across to carry one scene into the next.", {
    kind: "shape-wipe", c: ["#DAC898", "#171B18", "#233D32", "#F5F2EA"], t: ["Next"],
  }),
  graphic("geometric-grid", "brand", "Geometric grid", "A grid of shapes turns tile by tile around a single word.", {
    kind: "geo-grid", v: "3x4", c: ["#F5F2EA", "#171B18", "#233D32", "#DAC898"], t: ["FORM"],
  }),
  graphic("glass-orbit", "brand", "Glass orbit loop", "A glossy form turns slowly with small spheres orbiting it — a calm background loop.", {
    kind: "blob-3d", v: "blob", c: ["#0E110F", "#FFFFFF", "#8FB9A2", "#DAC898"],
  }),
  graphic("ribbon-flow", "brand", "Ribbon flow", "A soft ribbon folds through the frame — an intro or background loop.", {
    kind: "blob-3d", v: "ribbon", c: ["#E9E4D8", "#1E2420", "#DAC898", "#8FB9A2"],
  }),
];

export const templateIds = templates.map((t) => t.id) as [string, ...string[]];

/**
 * Maps a stored template id to a current one. Saved briefs and API calls made
 * before the library was de-duplicated may carry old motion-style ids; they map
 * to the template with the same composition, or to nothing (Era chooses).
 */
export function resolveTemplateId(id: unknown): string | undefined {
  if (typeof id !== "string" || !id) return undefined;
  if (templates.some((t) => t.id === id)) return id;
  return legacyMotionStyleIds[id];
}

export function getTemplate(id: string | null | undefined): Template | undefined {
  const resolved = resolveTemplateId(id);
  return resolved ? templates.find((t) => t.id === resolved) : undefined;
}

export function getTemplateCategory(id: TemplateCategoryId): TemplateCategory {
  return templateCategories.find((c) => c.id === id)!;
}

export function templatesIn(category: TemplateCategoryId | "all"): readonly Template[] {
  return category === "all" ? templates : templates.filter((t) => t.category === category);
}

export function templatesForType(type: MotionTypeId): readonly Template[] {
  return templates.filter((t) => t.types.includes(type));
}
