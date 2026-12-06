import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isLaunchRequest, LAUNCH_SCENE_KINDS, LAUNCH_STYLES, parseLaunch } from "../src/lib/render/launch.ts";
import { buildRenderSpec, parsePlan } from "../src/lib/render/spec.ts";
import { launchSoundtrack, launchVoiceover } from "../sandbox/render/launch-audio.mjs";

// Launch films: Epoch's plan (a fixture made by POST /v1/launch/plan) → Era's render spec → the score and voiceover.

const planText = readFileSync(new URL("./fixtures/launch-keynote-plan.json", import.meta.url), "utf8");

test("launch: a plan with a launch block becomes a full-motion spec drawn by the launch templates", () => {
  const parsed = parsePlan(planText);
  assert.ok(parsed.ok);
  const spec = buildRenderSpec({ plan: parsed.plan, kind: "caption_only", aspect: "16:9", hasFootage: false });
  assert.equal(spec.kind, "full_motion");
  assert.ok(spec.launch && spec.launch.scenes.length >= 8);
  assert.equal(spec.duration, JSON.parse(planText).duration);
  assert.deepEqual(spec.scenes, []);
  assert.deepEqual(spec.sfx, []); // the sound design is in the score
  assert.equal(spec.music?.url, "launch:score");
  assert.ok(spec.voiceover?.text);
  assert.ok(spec.launch.scenes.every((s) => (LAUNCH_SCENE_KINDS as readonly string[]).includes(s.kind) && s.end > s.start && s.end <= spec.duration + 1e-6));
});

test("launch: unknown scenes, bad colours and stray times are refused or dropped", () => {
  const raw = JSON.parse(planText).launch;
  const odd = { ...raw, scenes: [...raw.scenes, { kind: "explode_everything", start: 1, end: 2 }, { kind: "statement", start: 99, end: 120, title: "late" }] };
  const l = parseLaunch(odd, 40);
  assert.ok(l);
  assert.ok(!l.scenes.some((s) => s.title === "late") && l.scenes.every((s) => (LAUNCH_SCENE_KINDS as readonly string[]).includes(s.kind)));
  assert.equal(parseLaunch({ ...raw, brand: { ...raw.brand, colors: { ...raw.brand.colors, accent: "red" } } }, 40), null);
  assert.equal(parseLaunch({ ...raw, scenes: raw.scenes.map((s: Record<string, unknown>) => ({ ...s, image: "http://insecure.test/x.png" })) }, 40)?.scenes.some((s) => s.image), false);
  // With footage, a launch block is ignored: it's an ordinary edit.
  const parsed = parsePlan(planText);
  assert.ok(parsed.ok);
  assert.equal(buildRenderSpec({ plan: parsed.plan, kind: "hybrid", aspect: "16:9", hasFootage: true, sourceDuration: 40 }).launch, undefined);
});

test("launch: requests and styles are recognised", () => {
  for (const p of ["Make a launch video for Orbit", "a promo video for my bakery", "logo sting for my channel", "keynote style launch for Northwind", "Launch video style: Brand film (brand_film)."]) {
    assert.ok(isLaunchRequest(p), p);
  }
  for (const p of ["「ソラノート」の15秒の縦型ローンチ動画を作って", "솔라노트 출시 영상 만들어줘", "给我做一个产品发布视频", "اعمل فيديو إطلاق لتطبيقي",
    "Haz un video de lanzamiento para mi app", "Fais une vidéo de lancement pour Orbit", "Erstelle ein Launch-Video für Orbit", "Сделай промо-ролик для приложения"]) assert.ok(isLaunchRequest(p), p);
  for (const p of ["edit my podcast", "add captions to this video", "make my launch day vlog punchy"]) assert.ok(!isLaunchRequest(p), p);
  assert.deepEqual(LAUNCH_STYLES.map((s) => s.id), ["product_launch", "kinetic_reel", "keynote", "hook_3s", "logo_sting", "brand_film", "making_of"]);
});

test("launch: the score is a WAV of the film's length, loud enough, never clipped", () => {
  const parsed = parsePlan(planText);
  assert.ok(parsed.ok);
  const spec = buildRenderSpec({ plan: parsed.plan, kind: "full_motion", aspect: "16:9", hasFootage: false });
  const wav = launchSoundtrack(spec);
  assert.equal(wav.toString("ascii", 0, 4), "RIFF");
  const samples = new Int16Array(wav.buffer, wav.byteOffset + 44, (wav.length - 44) / 2);
  assert.ok(Math.abs(samples.length / 2 / 48000 - spec.duration) < 0.1);
  let peak = 0;
  let quiet = 0;
  for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
  assert.ok(peak > 20000 && peak <= 32767);
  // "One more thing" drops the music: that stretch is far quieter than the rest.
  const omt = spec.launch!.scenes.find((s) => s.kind === "one_more_thing")!;
  for (let i = Math.round((omt.start + 0.3) * 48000) * 2; i < Math.round((omt.end - 0.1) * 48000) * 2; i++) quiet = Math.max(quiet, Math.abs(samples[i]));
  assert.ok(quiet < peak * 0.25, `${quiet} vs ${peak}`);
});

test("launch: voiceover lines land on their scenes and never overlap", async () => {
  const parsed = parsePlan(planText);
  assert.ok(parsed.ok);
  const spec = buildRenderSpec({ plan: parsed.plan, kind: "full_motion", aspect: "16:9", hasFootage: false });
  const spoken: string[] = [];
  let graph = "";
  const run = async (_cmd: string, args: string[]) => {
    if (args.includes("-filter_complex")) graph = args[args.indexOf("-filter_complex") + 1];
    return { code: 0, stderr: "Duration: 00:00:01.80, start" };
  };
  const out = await launchVoiceover({ spec, dir: "/tmp", ffmpeg: "ffmpeg", run, speak: async (line: string) => (spoken.push(line), true) });
  assert.equal(out, "/tmp/voiceover.mp3");
  const says = spec.launch!.scenes.filter((s) => s.say);
  assert.ok(spoken.length >= 3 && spoken.every((l, i) => l === says[i].say));
  const delays = [...graph.matchAll(/adelay=delays=(\d+)/g)].map((m) => Number(m[1]) / 1000);
  for (let i = 1; i < delays.length; i++) assert.ok(delays[i] >= delays[i - 1] + 1.8, "a line starts after the one before ends");
  assert.ok(Math.abs(delays[0] - (says[0].start + 0.12)) < 0.01);
});

test("launch: real recorded effects land on the picture's moves, never in the quiet beats", async () => {
  const { launchCues } = await import("../src/lib/render/spec.ts");
  const parsed = parsePlan(planText);
  assert.ok(parsed.ok);
  const spec = buildRenderSpec({ plan: parsed.plan, kind: "full_motion", aspect: "16:9", hasFootage: false, sfxBase: "https://epoch.test" });
  assert.ok(spec.sfx && spec.sfx.length >= 6);
  assert.ok(spec.sfx.every((c) => c.url?.startsWith("https://epoch.test/v1/library/sfx/") && c.at >= 0 && c.at < spec.duration));
  const omt = spec.launch!.scenes.find((s) => s.kind === "one_more_thing")!;
  assert.ok(!spec.sfx.some((c) => c.at > omt.start + 0.2 && c.at < omt.end - 0.2));
  assert.deepEqual(launchCues(spec, undefined, "x"), []); // no library: the score's own sound design
  // The score leaves the moves with real effects to them (only typing and shimmers stay synthesised).
  const withReal = launchSoundtrack(spec);
  const without = launchSoundtrack({ ...spec, sfx: [] });
  assert.notDeepEqual(withReal.subarray(44, 4000), without.subarray(44, 4000));
});
