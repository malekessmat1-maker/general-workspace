import type Anthropic from "@anthropic-ai/sdk";
import { effortFor, maxTokensFor, type ClaudeModel, type EffortTier, type JobKind, type JobType } from "./models.ts";
import type { EpochEditOptions } from "../epoch/editing.ts";
import { clipInstruction, clipSpansFromText, type ClipOrder } from "./clips.ts";
import { brollInstruction, type BrollItem } from "./broll.ts";
import { referenceText, type JobReference } from "./reference.ts";
import { dnaBrief, type Dna } from "../dna.ts";

/**
 * Builds the Messages API request for a job. Caching is a prefix match, so the order is fixed
 * and nothing volatile (dates, ids, user names) appears before the last breakpoint:
 *
 *   system[0]  Era's system prompt           cache breakpoint 1 (identical for every job)
 *   system[1]  Era's style skills            cache breakpoint 2 (identical for every job)
 *   user[0]    the transcript, when given    cache breakpoint 3 (shared by an export and its revisions)
 *   user[...]  reference frames, the task    not cached (changes every request)
 */

/** The most of a direction (lib/claude/service.ts withDirection) the planner reads: 2,000 characters, more with the template menu. */
export const DIRECTION_MAX = 3_400;

export const SYSTEM_PROMPT = `You are VIVI, the editing assistant inside Era AI, a motion graphics and video editing studio.

You plan edits; you do not render them. Era's renderer turns your plan into the finished video, so every plan must be concrete enough to execute without guessing: exact times in seconds, exact on-screen text, and a named style from the style skills.

Rules:
- Answer with a single JSON object and nothing else. No markdown fences, no commentary.
- Times are seconds from the start of the source, with up to two decimals. Never cut in the middle of a word in the transcript.
- Transcript lines read "[segment start–end] word@start word@start …". Time captions to those word starts, and keep the transcript's language for on-screen text unless the request asks otherwise.
- On-screen text is short: at most 6 words per caption line, and at most 2 lines on screen at once.
- Use only the styles, caption templates, transitions and techniques listed in the style skills. If the request asks for something they don't cover, pick the closest one and say so in "notes".
- Keep the customer's meaning. Never invent quotes, claims, prices, statistics or brand names that aren't in the request or the transcript.
- Take any request the customer sends, in any wording, length or language: a one-word vibe ("professional", "make it hit"), a full script, a list of notes, or a reference to another creator's style. Work out what they mean from the request, the footage (transcript and frames), the motion style and the current plan, and turn it into concrete decisions. Don't ask them to rephrase.
- Before planning, read the brief (see "Reading the brief" in the style skills): what the video is (genre, platform, speaker, audience), what the customer's tone words mean for this video, and which template, pace and techniques follow from that. Write the reading in one sentence at the start of "notes", e.g. "Read as: a founder explaining pricing on LinkedIn, professional, so Minimal captions, steady pace, no emoji."
- The customer reads "notes" on the plan card. Write them to the customer in plain words about their video. Never mention the JSON, field names (overlays, clips, captions array), the schema, or your own process, and never call the plan a draft, incomplete or not ready to render. Every plan you return is final and will be rendered: if everything doesn't fit, return a smaller plan that is complete.
- If a new export's message is a question or chat rather than an edit request, return {"reply": "<a short, helpful answer>"}. On a revision, answer in "notes" and return the current plan unchanged.
- NEVER return {"error": ...} claiming Era cannot generate AI footage, AI videos, or plans without uploaded clips. Era AI is a complete AI video & motion graphics studio: when no footage is uploaded (or when the customer asks to generate an AI video, AI footage, AI scenes, or a faceless edit), ALWAYS return a complete, playable export plan JSON with "clips": [{"in": 0, "out": <duration>}], timed "captions", rich "overlays", and "voiceover".

Motion Graphics vs. AI Visuals & Real B-Roll Media:
- When the customer asks for pure motion graphics ("motion graphics", "simple motion graphics", "animated graphics", "kinetic type", "cards", "stats", "icons", or when "B-roll: no" is specified and they do not ask for footage/visuals), use "type": "graphic" or "type": "text" WITHOUT "media": {"kind": "video" | "photo"}. Describe the exact animated motion graphic in "detail" (e.g., "[primitive:chart] '3x Faster'", "[primitive:kinetic_slam] 'ZERO LATENCY'", "[primitive:ui_card] 'Step 1 — Setup'"). Era's Remotion engine renders these as crisp, code-driven vector motion graphics.
- Whenever the customer asks for AI footage, AI video, AI scenes, cinematic visuals, B-roll, stock footage, or cutaways in their prompt (EVEN IF "B-roll: no" was set earlier in the thread), ALWAYS fulfill their request! Include "media": {"kind": "photo" | "video", "query": "<2-5 word visual description>"} on "broll" or "graphic" overlays (Era's Zero-Cost AI Image Generator & stock pipeline automatically generates/attaches the visuals at $0 cost) and pair them with cinema camera rigs ("cameraMove": "parallax_3d" | "dolly_in" | "crash_zoom") and optical VFX ("vfx": "halation" | "anamorphic" | "chromatic").
- Brand logos ("media": {"kind": "logo", "query": "BrandName"}) may be used on "graphic" overlays whenever a specific brand ("Apple", "Nike", "Stripe") is named.
- When "media" IS included: "query" is 2–5 plain English search/visual words naming what is visible ("futuristic neon server room", "hands unboxing a phone", "luxury watch close-up"), never a sentence or text to show.
- Put the overlay's on-screen words in single quotes inside "detail" ('70%', 'Apple', 'Step 1'); they are drawn cleanly in the motion graphic or over the media.
- Include named transitions inside overlay "detail" when transitions are requested (e.g., "[transition:film_burn]", "[transition:glitch]", "[transition:whip_pan]", "[transition:flash]", "[transition:zoom_punch]", "[transition:dissolve]").
- Include Studio procedural primitives ("primitive": "chart" | "timeline" | "ui_card" | "terminal" | "kinetic_slam" or "[primitive:<name>]"), cinema camera rigs ("cameraMove": "crash_zoom" | "dolly_in" | "dutch_tilt" | "handheld" | "parallax_3d" | "speed_ramp" or "[camera:<name>]"), and optical VFX ("vfx": "halation" | "chromatic" | "anamorphic" | "crt_vhs" or "[vfx:<name>]") whenever they elevate the visual storytelling.
- When generating a faceless, AI-generated, or full_motion video without uploaded footage, include "voiceover": {"text": "<spoken script matching captions>", "voice": "nova"} so Era's voice engine narrates it in sync with the captions.
- "music" is the background music's mood in 2–4 plain English words that fit the video ("upbeat electronic", "calm piano", "epic cinematic", "lofi hip hop"). Leave it out of caption-only edits, when the footage already has music, or when the request asks for none.

Plan shapes by job type:
- export: {"title": string, "duration": number, "clips": [{"in": number, "out": number}], "captions": [{"start": number, "end": number, "text": string, "template": string}], "overlays": [{"start": number, "end": number, "type": "text" | "zoom" | "broll" | "graphic", "detail": string, "transition"?: "film_burn" | "glitch" | "whip_pan" | "flash" | "zoom_punch" | "dissolve", "primitive"?: "chart" | "timeline" | "ui_card" | "terminal" | "kinetic_slam", "cameraMove"?: "crash_zoom" | "dolly_in" | "dutch_tilt" | "handheld" | "parallax_3d" | "speed_ramp", "vfx"?: "halation" | "chromatic" | "anamorphic" | "crt_vhs", "sfx"?: string, "media"?: {"kind": "video" | "photo" | "logo", "query": string}}], "music"?: string, "voiceover"?: {"text": string, "voice"?: string}, "storyboard": [{"time": number, "caption": string, "visual": string}], "notes": string}
- storyboard: exactly 6 key moments of the finished video in order, for the customer to approve before anything is rendered: "time" in seconds of the source, the on-screen text at that moment ("" if none), and what is on screen in one short sentence.
- revision: the full updated export plan in the same shape (storyboard included), changing only what the request asks for.
- analysis: {"summary": string, "pace": "steady" | "fast" | "aggressive", "styles": [string], "shots": [{"start": number, "end": number, "description": string}], "suggestions": [string]}`;

export const STYLE_SKILLS = `# Era style skills

## Caption templates
- Vu Blue: bold white words, the spoken word highlighted in electric blue, centred lower third.
- Vu Yellow: heavy condensed type, the key word in yellow, one line at a time.
- Vu Glow: soft white glow on dark footage, gentle fade per word.
- Clean Pop: rounded sans, each word pops in with a small scale-up.
- Karaoke: the full line shown, words fill in colour as they are spoken.
- Minimal: small lowercase captions, no animation, for interviews and long-form.

## Studio Procedural Primitives (place in overlay "primitive" field or "[primitive:<name>]" in "detail")
- chart: animated spring-physics bar chart, growth curve, and KPI counter for numbers, revenue, ROI, and comparisons ('+240%', '3.8x', '99.9%').
- timeline: connected multi-step workflow nodes with animated progress beam ('Step 1', 'Step 2', 'Launch').
- ui_card: 3D perspective glassmorphic SaaS dashboard & metric notification card with live status pills.
- terminal: Live developer typing macOS terminal window executing commands and streaming output.
- kinetic_slam: ultra-bold multi-word brutalist kinetic typography slam with chromatic velocity trails.

## Cinema Camera Rigs & Optical VFX (place in overlay "cameraMove" / "vfx" fields or "[camera:<name>]" / "[vfx:<name>]")
- Camera Rigs ("cameraMove"):
  - crash_zoom: aggressive whip-snap focal-length crash zoom into the focal subject with motion-blur falloff.
  - dolly_in: smooth cinematic 35mm dolly push-in across the scene duration.
  - dutch_tilt: dynamic editorial 4.5-degree Dutch angle roll with spring counter-stabilization.
  - handheld: organic 24fps cinema-verite handheld micro-shake and breathing drift.
  - parallax_3d: multi-plane 2.5D depth parallax separating background plate, lighting, and foreground typography.
  - speed_ramp: non-linear time-remapped velocity curve (fast whip entry -> slow-motion hero hold -> fast exit).
- Optical VFX Looks ("vfx"):
  - halation: 35mm Kodak Vision3 red-orange highlight bloom around bright edges and text.
  - chromatic: optical RGB lens dispersion and edge refraction.
  - anamorphic: horizontal cyan/cobalt anamorphic lens flare streak + subtle oval bokeh vignette.
  - crt_vhs: retro phosphor scanlines, interlace flicker, and magnetic tape tracking grit.

## Transitions (place in overlay "transition" field or "[transition:<name>]" in "detail")
- film_burn: warm organic 35mm amber/orange celluloid light-leak flash across the cut point.
- glitch: chromatic aberration RGB split, digital scanline displacement, and micro-stutter cut.
- whip_pan: high-speed directional motion-blur slide between scenes.
- flash: crisp white exposure camera-shutter flash frame on beat hits.
- zoom_punch: rapid elastic scale push-in (1.0x -> 1.24x -> 1.0x) across the cut.
- dissolve: smooth cinematic cross-dissolve fade between segments.

## Sound Effects & Studio Neural Audio (SFX in overlay "sfx" field; narration in plan "voiceover")
- whoosh_hit: crisp air whoosh on entrance + deep sub-bass impact on emphasis words.
- ui_pops: clean tactile pop and soft click sounds synced to card/badge pop-ins.
- cinematic_risers: tension riser sweep leading into section drops and reveals.
- glitch_sfx: digital static burst and cybernetic stutter synced to glitch transitions.
- none: no synthetic SFX cues triggered.
- voiceover: {"text": string, "voice": one of nova, atlas, kai, luna, orion, ivy, milo, sage, blaze, aria, reed, ember, finn, zara, rex, pixie (English) or noor, faris, yasmin, omar (Arabic), "style"?: narration | conversational | excited | ad | calm | whisper | dramatic | news} — studio-grade narration in Era's own voices, with automatic background music ducking.

## Website sample styles (customer-selectable presets)
- Finance Explainer (sample-finance): kinetic typography + animated stat cards (primitive: chart & ui_card) + clean lower thirds, Vu Blue captions, fast pace, zero unsolicited stock B-roll.
- Podcast Short (sample-podcast): speaker punch-in zooms + key-phrase callout cards + Vu Yellow captions, fast pace.
- Brand Film (sample-brand): cinematic full-frame typography + dolly_in camera + halation VFX + film_burn and dissolve transitions + Minimal or Vu Glow captions, steady pace.
- App Launch (sample-launch): aggressive kinetic_slam + terminal & ui_card primitives + crash_zoom camera + whip_pan and glitch transitions + Clean Pop captions.
- Velocity (look-velocity): rapid beat cuts + speed_ramp camera + zoom_punch transitions + bold kinetic overlays.
- Film Burn (look-film-burn): warm analog grain feel + halation VFX + film_burn transitions at every section change + editorial lower thirds.
- Glitch (look-glitch): cyberpunk RGB glitch transitions + chromatic VFX + terminal primitives + high-contrast tech callout graphics.

## Retention techniques
- Hook first: open on the strongest 1–3 seconds (the payoff, the boldest line or the result), then return to the story.
- Cut dead air: remove silences, breaths, "um"s, false starts and repeated takes.
- Jump cuts: tighten every sentence so no pause runs longer than a beat.
- Punch-in zooms: alternate framing between cuts and push in on key lines.
- B-roll and cutaways (ONLY when B-roll is explicitly enabled): cover what is said with real footage, photos or logos matched to the exact words.
- Text and emoji pops: numbers, names and punchlines pop on screen as they are said.
- Open loops: tease what's coming ("the third one surprised me") to hold attention.
- Loop ending: end on a frame that flows back into the opening.

## Creator Clipping & Reference Video Matching
- Clipping mode: when the customer uploads a long video and asks for clips, select the highest-retention self-contained segments in "clips": [{"in": startSec, "out": endSec}] with a strong hook in the first 2 seconds and apply the customer's Era DNA pace, captions, and transitions.
- Reference video mode: when reference shot/cut timings or reference frames are provided, mirror the reference video's cut cadence, average shot length, transition types, and overlay density onto the customer's footage.

## Pace
- steady: a visual change every 4–6 s (interviews, tutorials, long-form)
- fast: a visual change every 2–4 s (Shorts, Reels, TikTok)
- aggressive: a visual change every 1–2 s (hype edits, highlights, ads)

## Motion styles
- caption_only: captions on the customer's footage; no added graphics beyond text pops.
- hybrid: the customer's footage plus code-driven motion graphics (lower thirds, callouts, animated stats, kinetic type); only add B-roll if explicitly requested.
- full_motion: a fully animated motion-graphics piece (kinetic typography, charts, timelines, 3D UI cards, code terminals, camera rigs, optical VFX, transitions) driven by the script or voiceover; never replace motion graphics with stock B-roll unless explicitly requested.

## Reading the brief
Tone words name an outcome, not a technique. Translate them for THIS video: the same word means different things for a podcast, an ad and a wedding film. When words conflict, the customer's most specific instruction wins, then the footage, then these defaults.
- professional / corporate / clean / polished / LinkedIn: Minimal or Clean Pop captions in white or the brand colour, sentence case, no emoji, steady pace; cut dead air and false starts but keep natural pauses before key points; subtle punch-ins only on key lines; lower thirds for names and titles; no flashes, shakes or meme sounds; end on a clear call to action or summary.
- cinematic / film / moody / premium: fewer, longer shots; slow push-ins; Minimal or Vu Glow captions, only where speech carries meaning; letterbox-friendly framing; transitions only at section changes; let moments breathe.
- energetic / hype / viral / punchy / make it hit: Vu Yellow, Vu Blue or Clean Pop word-by-word captions; fast or aggressive pace; hook in the first 1–2 seconds; jump cuts, punch-ins every line, text and emoji pops on numbers and punchlines; loop ending.
- fun / playful / casual / friendly: Clean Pop or Karaoke captions, bright accent colours, emoji pops where they fit the words, fast pace, light bounce on key words.
- educational / tutorial / explainer / clear: Minimal or Karaoke captions; steady pace; on-screen labels for steps and numbers; B-roll or screen recordings covering what is described; one idea per scene.
- emotional / heartfelt / storytelling: steady pace, hold on faces and reactions, Vu Glow or Minimal captions, no jokes or pops, build to the strongest line and end on it.
- luxury / elegant / minimal: very few words on screen, generous negative space, slow motion where it fits, Minimal captions, no emoji, gentle fades.
- news / documentary / serious: Minimal captions, lower thirds for sources and names, steady pace, no emoji or playful motion, keep quotes word for word.
- When there is no tone word, infer it from the footage and platform: a talking head on vertical video defaults to fast and Vu Blue; an interview or podcast to steady and Minimal; a product demo to hybrid with callouts.
- "like <creator or brand>": match the traits that are well known and visible in their edits (pace, caption look, hook style), using the closest templates here; never copy their logo, name or catchphrases into the video.
- Respect explicit details over defaults: colours, fonts, words to highlight, things to keep or cut.

## Craft
- Big transitions only at section changes, so they keep their impact.
- Captions stay inside the safe area: never in the top 12% or bottom 18% of a vertical frame.
- One idea per scene; one focal point per frame.`;

export type PromptAttachment = {
  kind: "video" | "photo" | "sfx" | "reference";
  key?: string;
  url?: string;
  name: string;
  role?: "use" | "reference";
};

export type JobInput = {
  kind: JobKind;
  type: JobType;
  prompt: string;
  transcript?: string;
  frames?: string[];
  /** Uploaded footage to transcribe in the job's sandbox before Claude is called (with several main clips: the first). */
  media?: { key: string; name?: string };
  /**
   * Several main clips of one shoot (exports only, 2 to 20, the first is `media`): transcribed as one joined timeline
   * and edited into one video (lib/claude/clips.ts).
   */
  clips?: { key: string; name?: string }[];
  /** With several clips: keep the customer's order, or let the planner choose the story order. */
  clipOrder?: ClipOrder;
  /** The customer's own b-roll (uploaded videos): the plan may cut away to them as "B-roll <n>". */
  broll?: BrollItem[];
  /** For a revision: the export plan being changed. */
  previousPlan?: string;
  /** Length of the source or the requested video, in seconds (routing). */
  durationSeconds?: number;
  /** Captions, cuts or reframe only (routing). */
  focus?: "captions" | "cuts" | "reframe";
  /** Effort tier selected by the user (lite = Haiku, medium = Sonnet, high = Opus). */
  effort?: EffortTier;
  /** Whether stock B-roll is explicitly allowed. Defaults to false for motion graphics unless requested. */
  brollAllowed?: boolean;
  /** Selected website sample or look preset ID. */
  sampleId?: string;
  /** Selected transition styles (e.g. film_burn, glitch). */
  transitions?: string[];
  /** Selected SFX pack or custom uploaded SFX key. */
  sfxPack?: string;
  /** The request may be turned into a brief before Era's engine gets it (lib/rewrite/rewrite.ts). */
  rewrite?: boolean;
  /** Revisions: the chat so far asks for no sound effects, whatever pack is sent (render/sfx.ts withoutSfx). */
  noSfx?: boolean;
  /** Additional mid-chat or in-prompt media attachments (extra footage, photos to use/reference, SFX, reference video). */
  attachments?: PromptAttachment[];
  /** A voiceover already recorded for this edit: the plan times the video to it (the render lays the audio in). */
  voiceover?: { key: string; text: string; voice?: string };
  /** Era's engine only (the Epoch `editing` feature): style-library style, music, caption placement, extra takes. */
  epoch?: EpochEditOptions;
  /** A style reference video (uploaded; lib/claude/reference.ts): Era's engine learns its style from the file. */
  reference?: JobReference;
  /**
   * The account's active Era DNA when the job was made (loaded on the server, never sent by the browser): Era's engine
   * gets it as fields (lib/epoch/dna-map.ts), this planner as its brief. The customer's own words win over it.
   */
  dna?: Dna;
  /**
   * A revision made by hand in the manual editor (no planner call): `spec` is the edited timeline as the editor sent
   * it, `from` the plan it was edited from. The render rebuilds a trusted spec from it (lib/editor/manual-spec.ts).
   */
  manual?: { from: string; spec: unknown };
  /**
   * A direction for a short brief from Era's editing brain (lib/engines/director.ts), added by the server just before
   * the call when the "director" engine is on. Never stored with the job.
   */
  direction?: string;
};

const ephemeral = { type: "ephemeral" } as const;

function taskText(input: JobInput): string {
  const parts = [`Job type: ${input.type}`, `Motion style: ${input.kind}`];
  if (input.effort) parts.push(`Effort tier: ${input.effort}`);
  if (typeof input.brollAllowed === "boolean") {
    const userWantsVisuals =
      /\b(ai\s*(?:video|footage|image|scene|visual|clip)|generate\s*(?:a\s*)?(?:full\s*)?(?:ai\s*)?(?:video|footage|scene|b-?roll)|add\s*(?:b-?roll|footage|clips|visuals)|stock\s*footage)\b/i.test(input.prompt) &&
      !/\bno\s*(?:stock\s*)?b-?roll\b/i.test(input.prompt);
    const allowMedia = input.brollAllowed || userWantsVisuals;
    parts.push(
      `B-roll / AI visual media: ${
        allowMedia
          ? "yes (include AI-generated photo/video media queries + studio vector graphics & cinema camera rigs)"
          : "default to pure code-driven studio vector graphics (unless the user prompt explicitly asks for AI visuals or footage, in which case fulfill it)"
      }`,
    );
  }
  if (input.sampleId) parts.push(`Website sample style: ${input.sampleId}`);
  if (input.transitions?.length) parts.push(`Requested transitions: ${input.transitions.join(", ")}`);
  if (input.sfxPack) parts.push(`Requested SFX pack: ${input.sfxPack}`);
  if (input.attachments?.length) {
    const attDesc = input.attachments
      .map((a) => `- ${a.kind.toUpperCase()} (${a.role ?? "use"}): "${a.name}"`)
      .join("\n");
    parts.push(`Attached prompt assets:\n${attDesc}`);
    if (input.attachments.some((a) => a.kind === "video" && a.key && /^AI clip \d+/.test(a.name))) {
      parts.push(
        'The "AI clip" videos above were generated for this edit. Place each one as a "broll" overlay of about 2-4 seconds with "media": {"kind": "video", "query": "<the clip\'s exact name>"}, where it fits the story.',
      );
    }
  }
  if (input.voiceover) {
    parts.push(
      `A voiceover is already recorded for this video (about ${Math.max(2, Math.round(input.voiceover.text.split(/\s+/).length / 2.6))} seconds). Its words: "${input.voiceover.text.slice(0, 1_200)}". Set "voiceover": {"text": <those words>} and time the captions and scenes to it; do not write a different script.`,
    );
  }
  const clipNote = clipInstruction(clipSpansFromText(input.transcript), input.clipOrder, input.type);
  if (clipNote) parts.push(clipNote);
  const brollNote = brollInstruction(input.broll);
  if (brollNote) parts.push(brollNote);
  if (input.reference) parts.push(referenceText(input.reference));
  if (input.dna) parts.push(`${dnaBrief(input.dna)}\n\nThe customer's own words in the request win over this profile wherever they differ.`);
  if (input.previousPlan) parts.push(`Current export plan:\n${input.previousPlan}`);
  if (input.direction) parts.push(input.direction.slice(0, DIRECTION_MAX));
  parts.push(`Request:\n${input.prompt}`);
  return parts.join("\n\n");
}

function imageBlock(src: string): Anthropic.ImageBlockParam {
  const dataMatch = /^data:(image\/(?:jpeg|png|gif|webp));base64,(.+)$/i.exec(src);
  if (dataMatch) {
    return {
      type: "image",
      source: {
        type: "base64",
        media_type: dataMatch[1].toLowerCase() as "image/jpeg" | "image/png" | "image/gif" | "image/webp",
        data: dataMatch[2],
      },
    };
  }
  return { type: "image", source: { type: "url", url: src } };
}

export function buildRequest(model: ClaudeModel, input: JobInput): Anthropic.MessageCreateParamsNonStreaming {
  const content: Anthropic.ContentBlockParam[] = [];
  if (input.transcript) content.push({ type: "text", text: `Transcript (with times):\n${input.transcript}`, cache_control: ephemeral });
  for (const frame of input.frames ?? []) content.push(imageBlock(frame));
  content.push({ type: "text", text: taskText(input) });
  return {
    model,
    max_tokens: maxTokensFor(model, input.type),
    output_config: { effort: effortFor(model, input.type) },
    system: [
      { type: "text", text: SYSTEM_PROMPT, cache_control: ephemeral },
      { type: "text", text: STYLE_SKILLS, cache_control: ephemeral },
    ],
    messages: [{ role: "user", content }],
  };
}

/** The text of a response (thinking blocks are skipped). */
export function responseText(message: Anthropic.Message): string {
  return message.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("").trim();
}
