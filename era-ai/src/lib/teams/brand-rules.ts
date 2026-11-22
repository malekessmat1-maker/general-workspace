import { z } from "zod";
import type { RenderSpec } from "../../../sandbox/render/src/types.ts";

/**
 * A team's brand rules, checked against an edit before it renders. Pure (no server imports) so tests can run it.
 *
 *  - fonts: the only typefaces allowed for launch films' text (empty: any).
 *  - colors: the only colours allowed for scene and brand palettes, within `colorTolerance` (0–100, a perceptual
 *    distance in which 10 ≈ a shade apart). Near-black, near-white and greys are always allowed.
 *  - logo: whether the brand's logo must be in the video, and where it should sit (placement is recorded and shown to
 *    the team; the renderer decides launch-film logo placement itself today).
 *  - bannedWords: words and phrases that must never appear in captions, on-screen text or the voiceover.
 *  - disclaimers: lines that must appear on screen (captions or text), e.g. "#ad" or "Paid partnership".
 *  - enforce: "warn" asks before rendering; "block" refuses to render until the edit follows the rules.
 */

export const FONT_IDS = ["inter", "anton", "montserrat", "archivo", "serif"] as const;
export const LOGO_POSITIONS = ["any", "top-left", "top-right", "bottom-left", "bottom-right"] as const;

const hexColor = z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "Colours are written like #FF4D2E.");
const phrase = z.string().trim().min(1).max(120);

export const brandRulesSchema = z.object({
  fonts: z.array(z.enum(FONT_IDS)).max(FONT_IDS.length).default([]),
  colors: z.array(hexColor).max(24).default([]),
  colorTolerance: z.number().min(0).max(100).default(12),
  logo: z.object({ required: z.boolean().default(false), position: z.enum(LOGO_POSITIONS).default("any") }).default({ required: false, position: "any" }),
  bannedWords: z.array(phrase).max(200).default([]),
  disclaimers: z.array(z.string().trim().min(1).max(200)).max(10).default([]),
  enforce: z.enum(["warn", "block"]).default("warn"),
});

export type BrandRules = z.infer<typeof brandRulesSchema>;

export type BrandViolation = { rule: "font" | "color" | "logo" | "banned_word" | "disclaimer"; message: string };

/** A brand kit's fields the checks use (src/lib/epoch/editing.ts): a logo makes `logo.required` satisfiable. */
export type KitLike = { logoKey?: string | null } | null | undefined;

const norm = (s: string) => s.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();

/** Every bit of text the edit shows or says. */
export function specTexts(spec: RenderSpec): { onScreen: string[]; spoken: string[] } {
  const onScreen: string[] = [];
  const spoken: string[] = [];
  for (const c of spec.captions ?? []) onScreen.push(c.text);
  for (const s of spec.scenes ?? []) onScreen.push(...(s.keywords ?? []));
  if (spec.launch) {
    const b = spec.launch.brand;
    onScreen.push(b.name, b.tagline ?? "");
    for (const s of spec.launch.scenes ?? []) {
      onScreen.push(s.title ?? "", s.subtitle ?? "", ...(s.items ?? []));
      if (s.say) spoken.push(s.say);
    }
  }
  if (spec.voiceover?.text) spoken.push(spec.voiceover.text);
  if (spec.title) onScreen.push(spec.title);
  return { onScreen: onScreen.filter(Boolean), spoken };
}

const LATIN = /^[\p{Script=Latin}\p{N}\s'’-]+$/u;

/** Whole-word match for Latin-script words; plain containment for other scripts (Arabic, CJK, …). */
export function containsPhrase(text: string, phrase: string): boolean {
  const t = norm(text);
  const p = norm(phrase);
  if (!p) return false;
  if (!LATIN.test(p)) return t.includes(p);
  const esc = p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^\\p{L}\\p{N}])${esc}($|[^\\p{L}\\p{N}])`, "u").test(t);
}

function rgb(hex: string): [number, number, number] | null {
  const m = hex.trim().match(/^#?([0-9a-f]{6}|[0-9a-f]{3})$/i);
  if (!m) return null;
  const h = m[1].length === 3 ? m[1].split("").map((c) => c + c).join("") : m[1];
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/** sRGB → CIELAB (D65). */
function lab([r, g, b]: [number, number, number]): [number, number, number] {
  const lin = (c: number) => {
    const x = c / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  const Y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  const Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}

/** Perceptual distance (CIE76 ΔE). */
export function colorDistance(a: string, b: string): number {
  const x = rgb(a);
  const y = rgb(b);
  if (!x || !y) return Infinity;
  const [l1, a1, b1] = lab(x);
  const [l2, a2, b2] = lab(y);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

/** Black, white and greys (low chroma) are never brand colours, so they're always allowed. */
function neutral(hex: string): boolean {
  const c = rgb(hex);
  if (!c) return true;
  const [, a, b] = lab(c);
  return Math.hypot(a, b) < 8;
}

/** The edit's colours a viewer sees: scene palettes and a launch film's brand colours. */
export function specColors(spec: RenderSpec): string[] {
  const out = new Set<string>();
  for (const s of spec.scenes ?? []) for (const c of [s.palette?.bg, s.palette?.fg, s.palette?.accent]) if (c) out.add(c.toLowerCase());
  if (spec.launch) for (const c of Object.values(spec.launch.brand.colors)) if (c) out.add(c.toLowerCase());
  return [...out];
}

export function specFonts(spec: RenderSpec): string[] {
  if (!spec.launch) return [];
  return [...new Set([spec.launch.brand.font, spec.launch.brand.wordmarkFont].filter((f): f is NonNullable<typeof f> => Boolean(f)))];
}

/** Where a logo is in the edit: a launch film's brand logo, or a logo cutaway. */
export function specHasLogo(spec: RenderSpec): boolean {
  if (spec.launch?.brand.logo || spec.launch?.brand.logoFile) return true;
  return (spec.scenes ?? []).some((s) => s.media?.kind === "logo");
}

/** The rules this edit breaks (empty: it follows them). */
export function checkBrandRules(spec: RenderSpec, rules: BrandRules, kit?: KitLike): BrandViolation[] {
  const out: BrandViolation[] = [];
  const { onScreen, spoken } = specTexts(spec);

  for (const w of rules.bannedWords) {
    const where = onScreen.some((t) => containsPhrase(t, w)) ? "on screen" : spoken.some((t) => containsPhrase(t, w)) ? "in the voiceover" : null;
    if (where) out.push({ rule: "banned_word", message: `“${w}” appears ${where}, and it's on the team's banned list.` });
  }
  const screenText = onScreen.join("\n");
  for (const d of rules.disclaimers) {
    if (!containsPhrase(screenText, d) && !norm(screenText).includes(norm(d))) out.push({ rule: "disclaimer", message: `The required line “${d}” isn't on screen.` });
  }
  if (rules.fonts.length) {
    for (const f of specFonts(spec)) if (!(rules.fonts as string[]).includes(f)) out.push({ rule: "font", message: `The font “${f}” isn't one of the team's fonts (${rules.fonts.join(", ")}).` });
  }
  if (rules.colors.length) {
    const off = specColors(spec).filter((c) => !neutral(c) && !rules.colors.some((allowed) => colorDistance(c, allowed) <= Math.max(1, rules.colorTolerance)));
    if (off.length) out.push({ rule: "color", message: `${off.length === 1 ? "A colour" : `${off.length} colours`} outside the brand palette: ${off.slice(0, 6).join(", ")}.` });
  }
  // A launch film gets the brand kit's logo when it renders (render/launch-brand.ts), after this check runs.
  if (rules.logo.required && !specHasLogo(spec) && !(spec.launch && kit?.logoKey)) {
    out.push({ rule: "logo", message: kit?.logoKey ? "The brand logo isn't in this video." : "The rules ask for the brand logo, but the brand kit has no logo yet." });
  }
  return out;
}

/** Parses stored rules leniently (older or hand-edited rows): null when there's nothing usable. */
export function readRules(raw: unknown): BrandRules | null {
  if (!raw || typeof raw !== "object") return null;
  const r = brandRulesSchema.safeParse(raw);
  return r.success ? r.data : null;
}

/** Whether a set of rules asks for anything at all. */
export function hasRules(r: BrandRules | null): r is BrandRules {
  return Boolean(r && (r.fonts.length || r.colors.length || r.logo.required || r.bannedWords.length || r.disclaimers.length));
}
