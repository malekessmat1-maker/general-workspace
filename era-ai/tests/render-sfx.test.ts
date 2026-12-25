import { test } from "node:test";
import assert from "node:assert/strict";
import type { RenderScene } from "../sandbox/render/src/types.ts";
import { blankDna, dnaBrief } from "../src/lib/dna.ts";
import { soundCues } from "../src/lib/render/spec.ts";
import { askedCategories, fallbackSound, PACKS, SFX_SOUNDS, SfxPicker, sfxWish, withoutSfx } from "../src/lib/render/sfx.ts";

const BASE = "https://epoch.example";
const scene = (start: number, type: RenderScene["type"], extra: Partial<RenderScene> = {}): RenderScene => ({
  start, end: start + 1, type, keywords: [], icons: [], palette: { bg: "#000000", fg: "#ffffff", accent: "#ff0000" },
  transition: false, fullFrame: false, detail: "", ...extra,
});

test("the SFX library is wide and every pack's families exist in it", () => {
  assert.ok(SFX_SOUNDS.length >= 300);
  const cats = new Set(SFX_SOUNDS.map((s) => s.category));
  for (const [id, pack] of Object.entries(PACKS)) {
    for (const moment of ["cover", "text", "card", "money", "cta", "build"] as const) {
      assert.ok(pack[moment].some((c) => cats.has(c)), `${id}.${moment}`);
    }
  }
  assert.ok(SFX_SOUNDS.every((s) => s.anchorMs >= 0 && s.anchorMs <= s.durationMs));
});

test("the picker is seeded, varied and never repeats a file back to back", () => {
  const a = new SfxPicker("edit-1", "high");
  const b = new SfxPicker("edit-1", "high");
  const seqA = Array.from({ length: 8 }, () => a.pick(["hit"])!.id);
  const seqB = Array.from({ length: 8 }, () => b.pick(["hit"])!.id);
  assert.deepEqual(seqA, seqB);
  assert.ok(seqA.every((id, i) => i === 0 || id !== seqA[i - 1]));
  assert.ok(new Set(seqA).size >= 5);
  const riser = new SfxPicker("x").pick(["riser"], 1700);
  assert.ok(riser && riser.anchorMs <= 1700);
});

test("with Epoch's base URL, cues are real recordings whose moment lands on the cut", () => {
  const scenes = [
    scene(1, "graphic", { transition: true }),
    scene(3, "text", { detail: "We made $40k in sales" }),
    scene(5, "graphic"),
    scene(7, "text", { sfx: "record scratch" }),
    scene(9, "text", { detail: "Follow for part 2" }),
  ];
  const cues = soundCues(scenes, 12, { pack: "whoosh_hit", base: BASE, seed: "t" });
  assert.equal(cues.length, 5);
  for (const c of cues) {
    assert.ok(c.url?.startsWith(`${BASE}/v1/library/sfx/`), String(c.url));
    const s = SFX_SOUNDS.find((x) => x.id === c.id)!;
    const moment = c.at + s.anchorMs / 1000;
    assert.ok(scenes.some((sc) => Math.abs(sc.start - moment) < 0.002) || c.at === 0, `${c.id} at ${c.at}`);
  }
  const cat = (i: number) => SFX_SOUNDS.find((x) => x.id === cues[i].id)!.category;
  assert.ok(["whoosh", "whoosh_fast"].includes(cat(0)));
  assert.ok(["cash_register", "coin"].includes(cat(1)));
  assert.equal(cat(3), "record_scratch");
  assert.equal(cat(4), "notification");
  assert.deepEqual(soundCues(scenes, 12, { pack: "whoosh_hit", base: BASE, seed: "t" }), cues);
});

test("without a base URL the synthesized sounds play as before", () => {
  const cues = soundCues([scene(1, "text"), scene(2, "graphic")], 5, { pack: "whoosh_hit" });
  assert.deepEqual(cues, [{ at: 1, sound: "hit" }, { at: 2, sound: "pop" }]);
});

test("packs change the families, a glitch transition gets a glitch, asks map to categories", () => {
  const cin = soundCues([scene(2, "text")], 5, { pack: "cinematic_risers", base: BASE, seed: "c" });
  assert.ok(["boom", "braam", "sub_drop"].includes(SFX_SOUNDS.find((x) => x.id === cin[0].id)!.category));
  const gl = soundCues([scene(2, "graphic", { transition: true, transitionType: "glitch" })], 5, { pack: "ui_pops", base: BASE, seed: "g" });
  assert.equal(SFX_SOUNDS.find((x) => x.id === gl[0].id)!.category, "glitch");
  assert.deepEqual(askedCategories("Ka-ching!"), ["cash_register"]);
  assert.equal(askedCategories("something odd"), null);
  assert.equal(fallbackSound("whoosh_slow"), "whoosh");
  assert.equal(fallbackSound("impact"), "hit");
  assert.equal(fallbackSound("notification"), "pop");
});

// What the chat sends: the customer's words, then lines it adds from its own menus.
const chat = (text: string, pack = "whoosh_hit") => `${text}\n\nB-roll: no by default\nSFX slot: ${pack}\n\nFormat: 9:16`;

test("words that ask for no sound effects are understood", () => {
  for (const t of [
    chat("i want dynamic and animated captions and clean motion graphics, i dont want any sfx as well and no zoom ins just make it magical"),
    "no sfx", "No SFX please", "without any sound effects", "I don’t want sound effects", "do not add sound effects", "never add sfx",
    "remove all of the sound effects", "turn off sfx", "turn the sfx off", "take the sfx out", "sfx: none", "no more sound effects",
    "no music or sound effects", "i dont want any music, zooms or sfx", "no zoom ins, no sfx", "no whooshes or hits", "i don't want you to add sfx",
    "please stop adding sfx", "no need for sfx", "no sfx in the video", "no music or sfx on the video", "no sfx, just captions",
    "add sfx on the cuts. actually no sfx", "من غير مؤثرات صوتية", "بدون المؤثرات الصوتية", "مش عايز مؤثرات",
    "I want the sfx removed", "make the sfx go away", "can you not add sfx", "i want the video to not have sfx", "sfx are annoying, remove them",
    "no sfx in this one", "لا تضيف مؤثرات صوتية", "احذف المؤثرات الصوتية", "ما ابغى مؤثرات صوتية", "بدون موسيقى أو مؤثرات صوتية", "من غير sfx",
  ]) assert.equal(sfxWish(t), "none", t);
});

test("words that ask for sound effects, or say nothing about having them, don't turn them off", () => {
  for (const t of [
    "add sfx on the cuts", "don't skip the sfx", "never mute the sfx", "no music, add sfx", "no music and add sfx", "no music but keep the sfx",
    "no zooms, just use sfx", "no zooms, sfx on every cut", "no zoom ins. sfx on every cut", "i want sfx and no zoom ins", "no sfx\nadd sfx back",
    "i dont want zooms, i want sfx", "bring the sfx back", "ضيف مؤثرات صوتية",
    "no music, sfx only", "there are no sfx, add some", "why no sfx? add them", "turn on sfx", "unmute the sfx", "i dont want the sfx removed",
    "رجّع المؤثرات الصوتية", "ابغى مؤثرات صوتية", "لا تحذف المؤثرات الصوتية",
  ]) assert.equal(sfxWish(t), "some", t);
  for (const t of [chat("a 30s TikTok"), chat("make it", "none"), "", "no captions", "no music", "why are there still sfx?", "the sfx are too loud", "no sfx on the captions", "no loud sfx",
    "you added sfx again", "why are there no sfx?", "the video has no sfx, please fix", "no captions, the sfx are great", "remove filler words, captions, sfx, zooms", "بدون مؤثرات بصرية"]) {
    assert.equal(sfxWish(t), null, t);
  }
});

test("the creator's DNA, sent with every message, doesn't answer for the customer", () => {
  const dna = `\n\n${dnaBrief(blankDna("x"))}`;
  const m = (prompt: string) => ({ prompt: `${chat(prompt)}${dna}`, sfxPack: "whoosh_hit" });
  assert.equal(sfxWish(m("edit it").prompt), null);
  assert.equal(withoutSfx([m("no sfx"), m("bigger captions")]), true);
  assert.equal(withoutSfx([m("no sfx"), m("add sfx")]), false);
});

test("everyday sentences aren't read as their opposite, and what the editor adds isn't the customer's", () => {
  const editor = "\n\nCurrent timeline (edited by hand), 17.40 s, 9:16:\nSound effects at: 1.2, 3.4 s\nCaptions: I edit without sound effects";
  for (const t of [`no sfx${editor}`, "i dont want this video to have sfx", "no need to add sfx", "use music instead of sfx", "keep the music not the sfx",
    "there should be no sfx", "leave out sound effects", "sfx not needed", "متحطش مؤثرات صوتية", "مابغى مؤثرات", "لا موسيقى ولا مؤثرات"]) assert.equal(sfxWish(t), "none", t);
  for (const t of ["don't forget to add sfx", "لا تنسى تضيف مؤثرات صوتية", "dont change anything just add sfx", "can't you add sfx", "i dont want it without sfx",
    "don't be afraid to use sfx", "sfx are off, turn them on"]) assert.equal(sfxWish(t), "some", t);
  for (const t of [`bigger captions${editor}`, "you didn't add sfx", "it's boring without sfx", "i didn't ask you to remove the sfx", "remove the sfx from the intro",
    "don't add sfx to the captions", "the sfx are off beat", "the sfx get cut off at the end", 'edit it\nAdditional prompt footage clips attached: "podcast no sfx.mp4"']) assert.equal(sfxWish(t), null, t);
});

test("a very long message is read quickly", () => {
  const t0 = performance.now();
  for (const t of ["no " + "word ".repeat(40_000), "no " + "a, ".repeat(60_000), "sound ".repeat(40_000), " ".repeat(200_000)]) sfxWish(t);
  assert.ok(performance.now() - t0 < 2000);
});

test("no sound effects holds for the rest of the chat, until they are asked for or another pack is picked", () => {
  const m = (prompt: string, sfxPack?: string) => ({ prompt: chat(prompt, sfxPack), sfxPack });
  assert.equal(withoutSfx([m("edit it", "whoosh_hit")]), false);
  assert.equal(withoutSfx([m("no sfx", "whoosh_hit")]), true);
  assert.equal(withoutSfx([m("no sfx", "whoosh_hit"), m("bigger captions", "whoosh_hit"), m("yellow", "whoosh_hit")]), true);
  assert.equal(withoutSfx([m("edit it", "whoosh_hit"), m("remove the sfx", "whoosh_hit"), m("yellow", "whoosh_hit")]), true);
  assert.equal(withoutSfx([m("no sfx", "whoosh_hit"), m("why are there still sfx?", "whoosh_hit")]), true);
  assert.equal(withoutSfx([m("no sfx", "whoosh_hit"), m("add sfx", "whoosh_hit")]), false);
  assert.equal(withoutSfx([m("no sfx", "whoosh_hit"), m("bigger captions", "ui_pops")]), false);
  assert.equal(withoutSfx([m("edit it", "none")]), true);
  assert.equal(withoutSfx([m("edit it", "none"), m("bigger captions", "ui_pops")]), false);
});
