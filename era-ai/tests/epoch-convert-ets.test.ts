import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { captionTemplate, planFromTimeline, TEMPLATE_FOR_PRESET, type EtsTimeline } from "../src/lib/epoch/convert.ts";
import { buildRenderSpec, captionStyle, planSchema, type RenderPlan } from "../src/lib/render/spec.ts";
import { attachEpochMedia } from "../src/lib/render/epoch-media.ts";
import { splitBySource } from "../src/lib/claude/clips.ts";
import type { RenderSpec } from "../sandbox/render/src/types.ts";

/**
 * Epoch timelines → Era plans, on timelines Epoch itself wrote (tests/fixtures/epoch: brain/montage.py and
 * brain/heuristic.py run on a 96 s 1080p footage asset, exactly as `POST /v1/edits` returns them):
 *   ets-trailer-logo     trailer_teaser with a brand logo: dip-to-black transitions, a flash, a LUT + grain, a logo sting
 *                        on its own "logo" video track, booms and a riser on the sfx track, the music bed
 *   ets-velocity-ramps   velocity_amv: every shot on a speed curve, zoom punches, flashes, RGB splits, a shake
 *   ets-hype-slowmo      hype_highlight: one shot at 0.5×, zoom punches, flashes, hits
 *   ets-travel-whips     travel_cinematic: whip-pan transitions, Ken Burns drifts, a teal & orange LUT
 *   ets-split-hybrid     the hybrid talk style split screen: a second speaker on "video_b", karaoke captions, counters
 */

const load = (name: string) => JSON.parse(readFileSync(new URL(`./fixtures/epoch/${name}.json`, import.meta.url), "utf8")) as EtsTimeline & { tracks: Track[] };
type Item = { id: string; type: string; asset_ref?: string; timeline_start: R; source_in?: R; source_out?: R; speed?: unknown; effects?: { name: string; params: Record<string, unknown>; start?: R | null }[]; transition_in?: { name: string } | null; transition_out?: { name: string } | null; duration?: R };
type Track = { id: string; kind: string; items: Item[] };
type R = { value: number; rate: number };
const s = (t: R | null | undefined) => (t ? t.value / t.rate : 0);
const r = (sec: number) => ({ value: Math.round(sec * 1000), rate: 1000 });
const track = (tl: { tracks: Track[] }, id: string) => tl.tracks.find((t) => t.id === id)!;
const byTime = (items: Item[]) => [...items].sort((a, b) => s(a.timeline_start) - s(b.timeline_start));
const spec = (plan: RenderPlan, extra: Partial<Parameters<typeof buildRenderSpec>[0]> = {}): RenderSpec =>
  buildRenderSpec({ plan: planSchema.parse(plan), kind: "hybrid", aspect: "9:16", hasFootage: true, sourceDuration: 96, fps: 30, ...extra });
const near = (a: number, b: number, eps: number, what: string) => assert.ok(Math.abs(a - b) <= eps, `${what}: ${a} vs ${b}`);

test("trailer: only the footage track is the cut; the logo sting becomes the brand logo outro, not a cut", () => {
  const tl = load("ets-trailer-logo");
  const plan = planFromTimeline(tl);
  const video = byTime(track(tl, "video").items);
  const logo = track(tl, "logo").items[0];
  assert.equal(logo.asset_ref, "brand_logo");
  // bug: with no dialog track the logo clip (source 0 → its length) used to be appended to the cut as footage
  assert.equal(plan.clips.length, video.length);
  assert.deepEqual(plan.clips.map((c) => [c.in, c.out]), video.map((c) => [Math.round(s(c.source_in) * 1000) / 1000, Math.round(s(c.source_out) * 1000) / 1000]));
  // the sting plays on black after the last shot (Epoch's), which Era's cut doesn't have: the last seconds of the cut
  const sting = plan.overlays.filter((o) => o.media?.kind === "logo");
  assert.equal(sting.length, 1);
  assert.equal(sting[0].media!.query, "epoch:tl_trailer_teaser/brand_logo");
  near(sting[0].end, plan.clips.at(-1)!.out, 0.01, "the sting ends with the cut");
  assert.ok(sting[0].end - sting[0].start > 0.5);
  const out = spec(plan);
  const scene = out.scenes.find((sc) => sc.want?.kind === "logo")!;
  near(scene.end, out.duration, 1 / 30 + 1e-9, "the logo is the outro");
  assert.equal(scene.fullFrame || Boolean(scene.want), true);
});

test("trailer: dip-to-colour transitions and the flash land on the cut; the LUT and grain become the grade; the music is Epoch's track", () => {
  const tl = load("ets-trailer-logo");
  const plan = planFromTimeline(tl);
  const video = byTime(track(tl, "video").items);
  // which plan clips follow a clip with a transition out (dip_to_color → dip to black on the join)
  const after = video.flatMap((c, i) => (c.transition_out?.name === "dip_to_color" ? [i + 1] : []));
  assert.equal(after.length, 2);
  for (const k of after) assert.deepEqual(plan.clips[k].fx, [{ at: 0, kind: "dip_black" }], `clip ${k}`);
  const flashAt = video.findIndex((c) => c.effects?.some((e) => e.name === "flash"));
  assert.ok(plan.clips[flashAt].fx?.some((f) => f.kind === "flash"));
  assert.equal(plan.grade, "moody_documentary"); // look_noir_blue: near-monochrome, cold
  assert.equal(plan.music, "epoch:tl_trailer_teaser/music_epic");
  const out = spec(plan);
  // each dip is drawn exactly where its clip starts on the output
  let at = 0;
  const starts = plan.clips.map((c) => { const t = at; at += Math.round(c.out * 30) - Math.round(c.in * 30); return t / 30; });
  for (const k of after) assert.ok(out.transitions?.some((t) => t.kind === "dip_black" && Math.abs(t.at - starts[k]) < 1e-9), `dip at ${starts[k]}`);
  assert.deepEqual(out.grade, { look: "moody_documentary" });
  assert.equal(out.music?.query, "epoch:tl_trailer_teaser/music_epic");
});

test("trailer: a boom on the sfx track sounds the graphic it lands with; the rest are named in the notes; 'no sfx' still means none", () => {
  const tl = load("ets-trailer-logo");
  const plan = planFromTimeline(tl);
  const sting = plan.overlays.find((o) => o.media?.kind === "logo")!;
  assert.equal(sting.sfx, "sub_boom");
  assert.match(plan.notes!, /Not carried over: 3 sound effects away from any graphic/);
  const loud = spec(plan, { sfxBase: "https://epoch.example" });
  assert.ok(loud.sfx!.some((c) => /\/boom\//.test(c.url ?? "")), JSON.stringify(loud.sfx));
  // the customer said no sound effects: the render's "none" pack drops every cue, the boom included
  assert.deepEqual(spec(plan, { sfxPack: "none", sfxBase: "https://epoch.example" }).sfx, []);
});

test("velocity: every shot on a speed curve plays at its average speed, so the cut lasts what Epoch's does", () => {
  const tl = load("ets-velocity-ramps");
  const plan = planFromTimeline(tl);
  const video = byTime(track(tl, "video").items);
  assert.ok(video.every((c) => typeof c.speed === "object"), "the fixture is all ramps");
  assert.equal(plan.clips.length, video.length);
  // a ramp's timeline length is where the next shot starts (montage lays them end to end)
  for (let i = 0; i + 1 < video.length; i++) {
    const tlLen = s(video[i + 1].timeline_start) - s(video[i].timeline_start);
    const want = (s(video[i].source_out) - s(video[i].source_in)) / tlLen;
    near(plan.clips[i].speed ?? 1, want, 0.01, `clip ${i} speed`);
  }
  const out = spec(plan);
  const epochLen = s(video.at(-1)!.timeline_start) + (s(video.at(-1)!.source_out) - s(video.at(-1)!.source_in)) / (plan.clips.at(-1)!.speed ?? 1) - s(video[0].timeline_start);
  near(out.duration, epochLen, video.length / 30, "output length"); // within a frame of rounding per shot
  assert.ok(out.segments.every((sg) => sg.speed && Math.abs(sg.srcOut - sg.srcIn - (sg.frames / 30) * sg.speed) < 1e-9), "the renderer's speed rule holds");
  // before: every ramp played at 1× (a 13 % longer cut) and nothing over it survived
  assert.ok(out.duration < plan.clips.reduce((n, c) => n + c.out - c.in, 0) - 2);
});

test("velocity: punches become zooms, flashes and RGB splits accents, a ramp's kick a zoom blur; the shake is named as not carried over", () => {
  const tl = load("ets-velocity-ramps");
  const plan = planFromTimeline(tl);
  const video = byTime(track(tl, "video").items);
  const punches = video.flatMap((c) => c.effects?.filter((e) => e.name === "zoom_punch") ?? []);
  const zooms = plan.overlays.filter((o) => o.type === "zoom");
  assert.equal(zooms.length, punches.length);
  assert.ok(zooms.every((z) => /Punch-in to 11[28]%/.test(z.detail)), JSON.stringify(zooms.map((z) => z.detail)));
  // a released punch (70 ms in, 260 ms out) is a short hold, not the rest of the shot
  assert.ok(zooms.every((z) => z.end - z.start < 0.5));
  const kinds = new Set(plan.clips.flatMap((c) => c.fx ?? []).map((f) => f.kind));
  assert.deepEqual([...kinds].sort(), ["flash", "glitch", "zoom_blur"]);
  // (a split under a flash at the same moment is one accent, the flash: take one on its own)
  const rgb = video.findIndex((c, i) => i > 0 && c.effects?.some((e) => e.name === "rgb_split") && !c.effects.some((e) => e.name === "flash"));
  const e = video[rgb].effects!.find((x) => x.name === "rgb_split")!;
  const fx = plan.clips[rgb].fx!.find((f) => f.kind === "glitch")!;
  near(fx.at, s(e.start) * plan.clips[rgb].speed!, 0.002, "the glitch sits where the split starts (source seconds)");
  assert.equal(plan.grade, "moody_documentary"); // look_bleach_bypass
  assert.match(plan.notes!, /camera shake on the footage/);
  const out = spec(plan);
  assert.ok((out.transitions?.length ?? 0) >= 30);
  assert.ok(out.zooms.length >= punches.length - 1);
});

test("hype: the 0.5× shot plays at half speed (it used to play at 1×)", () => {
  const tl = load("ets-hype-slowmo");
  const plan = planFromTimeline(tl);
  const video = byTime(track(tl, "video").items);
  const slow = video.findIndex((c) => c.speed === 0.5);
  assert.ok(slow >= 0);
  assert.equal(plan.clips[slow].speed, 0.5);
  assert.ok(plan.clips.every((c, i) => i === slow || c.speed === undefined));
  const out = spec(plan);
  const seg = out.segments.find((sg) => sg.speed === 0.5)!;
  near(seg.frames / 30, (s(video[slow].source_out) - s(video[slow].source_in)) / 0.5, 1 / 30, "slow shot length");
  // the cut lasts what Epoch's does, but for the freeze frame (a still Era's cut can't hold: named in the notes)
  const held = video.filter((c) => !(c as { freeze?: unknown }).freeze).reduce((n, c) => n + (s(c.source_out) - s(c.source_in)) / (typeof c.speed === "number" ? c.speed : 1), 0);
  near(out.duration, held, video.length / 30, "output length");
  assert.match(plan.notes!, /freeze frame/);
  assert.equal(plan.grade, "clean_high_contrast"); // look_punchy_social
});

test("a sped clip's captions and text survive and land where Epoch put them (speed-change bug)", () => {
  // heuristic-style talk: 3 s at 1×, then 4 s of source at 2× (2 s of timeline), then 2 s at 1×
  const tl: EtsTimeline = {
    id: "tl_speed",
    tracks: [
      { id: "video", kind: "video", items: [
        { type: "clip", asset_ref: "src", timeline_start: r(0), source_in: r(10), source_out: r(13) },
        { type: "clip", asset_ref: "src", timeline_start: r(3), source_in: r(20), source_out: r(24), speed: 2 },
        { type: "clip", asset_ref: "src", timeline_start: r(5), source_in: r(30), source_out: r(32) },
      ] },
      { id: "captions", kind: "captions", items: [{ type: "captions", timeline_start: r(0.2), preset: "vu_blue", words: [
        { text: "first", start: r(0.2), end: r(0.6) },
        { text: "fast", start: r(3.5), end: r(3.9) }, { text: "words", start: r(3.9), end: r(4.4) },
        { text: "last", start: r(5.5), end: r(6) },
      ] }] },
      { id: "popups", kind: "text", items: [{ type: "text", text: "2x", timeline_start: r(3.2), duration: r(1.5) }] },
    ],
  };
  const plan = planFromTimeline(tl);
  assert.deepEqual(plan.clips, [{ in: 10, out: 13 }, { in: 20, out: 24, speed: 2 }, { in: 30, out: 32 }]);
  // timeline 3.5 s is 0.5 s into the 2× clip: source 21 (before, these captions and the pop were dropped)
  assert.deepEqual(plan.captions.map((c) => [c.text, c.start, c.end]), [["first", 10.2, 10.599], ["fast words", 21, 22.798], ["last", 30.5, 30.999]]);
  assert.deepEqual(plan.overlays.map((o) => [o.detail, o.start, o.end]), [["'2x'", 20.4, 23.398]]);
  const out = spec(plan);
  assert.equal(out.duration, 7); // 3 + 4 ÷ 2 + 2: Epoch's timeline length
  assert.deepEqual(out.segments.map((sg) => [sg.srcIn, sg.srcOut, sg.frames, sg.startFrame, sg.speed]), [[10, 13, 90, 0, undefined], [20, 24, 60, 90, 2], [30, 32, 60, 150, undefined]]);
  // the captions are on the output where Epoch had them on its timeline
  near(out.captions[1].start, 3.5, 1 / 30, "fast words start");
  near(out.captions[2].start, 5.5, 1 / 30, "last starts");
  near(out.scenes[0].start, 3.2, 1 / 30, "the pop");
});

test("travel: whip pans land on their joins, drifts in are held tight for the half where they've arrived, teal & orange", () => {
  const tl = load("ets-travel-whips");
  const plan = planFromTimeline(tl);
  const video = byTime(track(tl, "video").items);
  const joins = video.flatMap((c, i) => (c.transition_out?.name === "whip_pan" ? [i + 1] : []));
  assert.equal(joins.length, 3);
  for (const k of joins) assert.deepEqual(plan.clips[k].fx, [{ at: 0, kind: "whip" }]);
  const zooms = plan.overlays.filter((o) => o.type === "zoom");
  assert.equal(zooms.length, video.length);
  // shot 0 drifts 1.0 → 1.06: tight (106 %) over its second half
  const z0 = zooms.find((z) => z.start >= plan.clips[0].in && z.end <= plan.clips[0].out)!;
  assert.equal(z0.detail, "Punch-in to 106%");
  near(z0.start, (plan.clips[0].in + plan.clips[0].out) / 2, 0.002, "from the middle");
  assert.equal(plan.grade, "teal_orange");
  const out = spec(plan);
  assert.equal(out.transitions?.filter((t) => t.kind === "whip").length, 3);
  assert.ok(out.zooms.every((z) => z.scale === 1.06));
});

test("split screen: the second speaker's track (video_b) isn't a cut; karaoke captions, counters, the warm film LUT and the music carry over", () => {
  const tl = load("ets-split-hybrid");
  const plan = planFromTimeline(tl);
  const main = track(tl, "video").items;
  assert.equal(track(tl, "video_b").items.length, 1);
  // bug: with no dialog track the bottom half's clip (same footage) was a second copy of the cut, doubling the video
  assert.equal(plan.clips.length, main.length);
  assert.deepEqual(plan.clips.map((c) => [c.in, c.out]), main.map((c) => [s(c.source_in), s(c.source_out)]));
  assert.match(plan.notes!, /split screen's second speaker/);
  assert.ok(plan.captions.length > 10 && plan.captions.every((c) => c.template === "Karaoke"));
  assert.ok(plan.overlays.filter((o) => o.type === "text").length >= 2);
  assert.equal(plan.grade, "vintage_film"); // lut_warm_film
  assert.equal(plan.music, "epoch:tl_split_hybrid/music_warm");
  assert.equal(spec(plan).duration, 40);
});

test("every one of Epoch's 58 caption presets has its own nearest Era style (not Clean Pop by default)", () => {
  const PRESETS = ["pop_bold", "karaoke", "highlight_keyword", "typewriter", "bounce_in", "emoji_inserts", "minimal_clean", "word_box", "box_pop",
    "gradient_fill", "outline_pop", "karaoke_fill", "emoji_pop", "neon_glow", "one_word", "subtitle_bar", "underline_sweep", "word_rise", "spotlight",
    "minimal", "soft_rise", "serif_story", "yellow_punch", "editor_box", "chrome", "ultraviolet", "blue_shine", "gilded", "hype_stack", "vu_blue",
    "vu_glow", "vu_yellow", "bold_punch", "punch_green", "pill_purple", "pill_yellow", "karaoke_clean", "duo_pop", "flash_bounce", "glide_pill",
    "masri_punch", "dim_reveal", "marker_sweep", "ali_clean", "iman_luxe", "editorial_serif", "sticker_pop", "size_ladder", "lalezar_hype",
    "masri_bold_pop", "speaker_color", "viral_pop", "number_pop", "bilingual_stack", "negative_box", "kinetic_max", "whip_punch", "masri_viral"];
  assert.equal(PRESETS.length, 58);
  assert.deepEqual(Object.keys(TEMPLATE_FOR_PRESET).sort(), [...PRESETS].sort());
  const styles = PRESETS.map((p) => captionStyle(TEMPLATE_FOR_PRESET[p], "hybrid"));
  // every template is one the renderer knows by name (clean_pop is the hybrid fallback, so only real "Clean Pop"s give it)
  for (const p of PRESETS) if (TEMPLATE_FOR_PRESET[p] !== "Clean Pop") assert.notEqual(captionStyle(TEMPLATE_FOR_PRESET[p], "hybrid"), "clean_pop", p);
  assert.ok(styles.filter((x) => x === "clean_pop").length <= 10, "at most the plain bold pops");
  assert.equal(new Set(styles).size, 9); // every style but depth (a server flag) is used
  assert.equal(captionStyle(TEMPLATE_FOR_PRESET.subtitle_bar, "hybrid"), "clean_block");
  assert.equal(captionStyle(TEMPLATE_FOR_PRESET.marker_sweep, "hybrid"), "highlighter");
  assert.equal(captionStyle(TEMPLATE_FOR_PRESET.pill_purple, "hybrid"), "word_pill");
  assert.equal(captionStyle(TEMPLATE_FOR_PRESET.neon_glow, "hybrid"), "vu_glow");
  // the key-word colour picks between the coloured-word styles (Era's plan has no colour field of its own)
  assert.equal(captionTemplate({ preset: "highlight_keyword", highlight_color: "#2F6BFF" }), "Vu Blue");
  assert.equal(captionTemplate({ preset: "blue_shine", accent: { color: "#FFD400" } }), "Vu Yellow");
  assert.equal(captionTemplate({ preset: "bold_punch", highlight_color: "#FF2D55" }), "Vu Yellow");
  assert.equal(captionTemplate({ preset: "karaoke", highlight_color: "#2F6BFF" }), "Karaoke");
  assert.equal(captionTemplate({ preset: "made_up" }), "Clean Pop");
});

test("b-roll cutaways enter with their transition and move like Epoch moved them", () => {
  const tl: EtsTimeline = {
    id: "tl_b",
    tracks: [
      { id: "video", kind: "video", items: [{ type: "clip", asset_ref: "src", timeline_start: r(0), source_in: r(0), source_out: r(12) }] },
      { id: "broll", kind: "video", items: [
        // heuristic.py: a stock cutaway with a light leak in and a slow drift (smooth_zoom 1.0 → 1.08)
        { type: "clip", asset_ref: "stock_1", timeline_start: r(2), source_in: r(0), source_out: r(2), transition_in: { name: "light_leak", duration: r(0.4) },
          effects: [{ name: "smooth_zoom", params: { start_scale: 1, end_scale: 1.08 } }] },
        { type: "clip", asset_ref: "stock_2", timeline_start: r(6), source_in: r(0), source_out: r(3), speed: { keys: [{ time: r(0), speed: 2 }, { time: r(1), speed: 0.5 }] },
          transition_in: { name: "whip_pan", duration: r(0.3) }, effects: [{ name: "rgb_split", params: {} }] },
      ] },
    ],
  };
  const plan = planFromTimeline(tl);
  const b = plan.overlays.filter((o) => o.type === "broll");
  assert.deepEqual(b.map((o) => [o.transition, o.cameraMove, o.vfx ?? null]), [["film_burn", "dolly_in", null], ["whip_pan", "speed_ramp", "chromatic"]]);
  assert.equal(plan.clips.length, 1); // the cutaways aren't cuts
  const out = spec(plan);
  assert.deepEqual(out.scenes.map((sc) => [sc.transitionType, sc.cameraMove, sc.vfx ?? null]), [["film_burn", "dolly_in", null], ["whip_pan", "speed_ramp", "chromatic"]]);
});

test("old timelines without track ids still cut every video track but the side ones; a lower third is a title card; a progress bar is named", () => {
  const tl: EtsTimeline = {
    id: "tl_old",
    tracks: [
      { kind: "video", items: [{ type: "clip", asset_ref: "src", timeline_start: r(0), source_in: r(0), source_out: r(6) }] },
      { id: "logo", kind: "video", items: [{ type: "clip", asset_ref: "logo_png", timeline_start: r(4), source_in: r(0), source_out: r(2) }] },
      { id: "graphics", kind: "motion_graphics", items: [
        { type: "graphic", kind: "lower_third", timeline_start: r(0), duration: r(3), params: { title: "Studio story", accent: "#FF5A1F" } },
        { type: "graphic", kind: "progress_bar", timeline_start: r(0), duration: r(6), params: {} },
      ] },
    ],
  };
  const plan = planFromTimeline(tl);
  assert.deepEqual(plan.clips, [{ in: 0, out: 6 }]);
  const lt = plan.overlays.find((o) => o.detail.startsWith("Lower third"))!;
  assert.deepEqual([lt.type, lt.detail, lt.start, lt.end], ["graphic", "Lower third 'Studio story'", 0, 2.999]);
  // the logo plays over the footage here: a logo scene where it plays
  const logo = plan.overlays.find((o) => o.media?.kind === "logo")!;
  assert.deepEqual([logo.start, logo.end, logo.media!.query], [4, 5.999, "epoch:tl_old/logo_png"]);
  assert.match(plan.notes!, /progress bar/);
  const out = spec(plan);
  assert.deepEqual(out.scenes.find((sc) => sc.detail.startsWith("Lower third"))!.keywords, ["Studio story"]);
});

test("the music Epoch chose is linked from Epoch at render time; one it can't link plays no music (never a search for its name); a logo stays a logo", async () => {
  const plan = planFromTimeline(load("ets-trailer-logo"));
  const base = spec(plan);
  const asked: string[] = [];
  const linked = await attachEpochMedia(base, "u1", async (_u, t, a) => (asked.push(`${t}/${a}`), { url: `https://r2.example/${a}`, kind: a === "brand_logo" ? "image" : "audio", credit: a === "music_epic" ? "Epoch original" : null }));
  assert.deepEqual(asked.sort(), ["tl_trailer_teaser/brand_logo", "tl_trailer_teaser/music_epic"]);
  assert.deepEqual(linked.music, { query: "epoch:tl_trailer_teaser/music_epic", url: "https://r2.example/music_epic", credit: "Epoch original" });
  assert.equal(linked.scenes.find((sc) => sc.want?.kind === "logo")!.media!.kind, "logo");
  const unlinked = await attachEpochMedia(base, "u1", async () => null);
  assert.equal(unlinked.music, undefined);
  // a plan's ordinary music mood is left for the music search
  const mood = await attachEpochMedia({ ...base, music: { query: "upbeat electronic" } }, "u1", async () => null);
  assert.deepEqual(mood.music, { query: "upbeat electronic" });
});

test("joined takes: a sped-up piece splits on its source frames and its parts still fill its output frames", () => {
  // 4 s of source at 2× (60 output frames) crossing from take 0 into take 1 at 10 s
  const parts = splitBySource([{ srcIn: 8, srcOut: 12, frames: 60, startFrame: 30, zoom: 1, speed: 2 }], [{ start: 0, end: 10 }, { start: 10, end: 20 }] as never, 30);
  assert.deepEqual(parts.map((p) => [p.src, p.srcIn, Math.round(p.srcOut * 1000) / 1000, p.frames, p.startFrame]), [[0, 8, 10, 30, 30], [1, 0, 2, 30, 60]]);
});
