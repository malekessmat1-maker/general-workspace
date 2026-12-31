/* eslint-disable @typescript-eslint/no-require-imports -- run by node as it is */
// A film without music gets a real, approved piece through the page: the suggestion, the change, the credit line, "remove the music",
// undo, export, download. Needs an engine with approved sounds switched on (GENESIS_FLAGS with real_sound_v1, EPOCH_SOUNDS).
//   PROJECT  a finished film of EMAIL without music     SAYS=ar  for a film that was asked for in Arabic
//   OFF=1    the sounds are switched off (EPOCH_SOUNDS stays set). A film without music is offered none. A film that got a piece before
//            keeps it, and its maker is named, through a change, taking it out, undo and the download
const { open, B, out, media, rows: begin } = require("./lib.cjs");
const fs = require("node:fs"), { execFileSync } = require("node:child_process");
const P = process.env.PROJECT, AR = process.env.SAYS === "ar", O = out("real-music-" + (AR ? "ar-" : "") + (process.env.OFF ? "off" : "on")), { rows, ok } = begin();
const ADD = AR ? "ضيف مزيكا هادية" : "Add calm music", TAKE = AR ? "شيل المزيكا" : "Remove the music";

/** The sound of a film, 8000 samples a second. */
const sound = (file) => { const b = execFileSync("ffmpeg", ["-v", "error", "-i", file, "-ac", "1", "-ar", "8000", "-f", "s16le", "-"], { maxBuffer: 1 << 28 }); return new Int16Array(b.buffer, b.byteOffset, b.length >> 1); };
/** 1: the same sound. */
const alike = (a, b) => { let ab = 0, aa = 0, bb = 0; for (let i = 0; i < Math.min(a.length, b.length); i++) { ab += a[i] * b[i]; aa += a[i] ** 2; bb += b[i] ** 2; } return ab / Math.sqrt(aa * bb || 1); };

(async () => {
  const { b, p } = await open(null, { acceptDownloads: true });
  const api = (u) => p.evaluate(async (u) => (await fetch("/api/genesis/engine/" + u)).json(), u);
  const view = () => api(`projects/${P}`);
  const music = async () => ((await api(`projects/${P}/timeline`)).layers ?? []).find((l) => l.id === "music")?.items ?? [];
  const idea = (t) => p.locator(`button:text-is("${t}")`);
  const rest = async (from) => { for (let i = 0; i < 300; i++) { const v = await view(); if (v.project?.version !== from && !["queued", "running"].includes(v.job?.status) && ["reviewing", "completed", "failed"].includes(v.project?.state)) return v; await p.waitForTimeout(2000); } throw new Error("no new version after ten minutes"); };
  const say = async (t) => { const from = (await view()).project.version, t0 = Date.now(); await p.fill("#ask", t); await p.press("#ask", "Enter"); const v = await rest(from); await p.waitForTimeout(3000); return { v, s: Math.round((Date.now() - t0) / 1000) }; };
  const heard = (v) => sound(media(P) + `preview_v${v}.mp4`);
  try {
    await p.goto(`${B}/genesis/${P}`); await p.waitForSelector("#ask"); await p.waitForTimeout(5000);
    const before = await view();
    if (process.env.OFF && (await music()).length) {
      const had = JSON.stringify((await music()).map((x) => x.name ?? x.label ?? x)), who = before.credit?.line, quiet = AR ? /كمبيوتر|مش متاحة/ : /computer|not at hand/;
      const reply = async () => (await p.locator("[data-testid=conversation] li").last().innerText()).replace(/\s+/g, " ").slice(0, 400);
      ok("the piece it got before is there, and its maker is named", /CC BY 4\.0/.test(who ?? ""), `${had} ${who}`);
      const same = async (v) => (await music()).length > 0 && v.credit?.line === who;
      const { v } = await say(AR ? "كبر الكلام المكتوب" : "Make the captions bigger"), told = await reply();
      ok("another change leaves both, and nobody says that a computer made it", (await same(v)) && !quiet.test(told), `version ${before.project.version} to ${v.project.version}: ${told}`);
      ok("it sounds as before the change", alike(heard(v.project.version), heard(before.project.version)) > 0.98, alike(heard(v.project.version), heard(before.project.version)).toFixed(4));
      const gone = await say(TAKE);
      ok("it can be taken out", !(await music()).length && !gone.v.credit, await reply());
      ok("no music is offered in its place", gone.v.music_to_add !== true && !(await idea(ADD).count()));
      await p.locator('button:has-text("Undo"):not([disabled])').first().click();
      const back = await rest(gone.v.project.version); await p.waitForTimeout(3000);
      ok("undo brings both back", await same(back), `version ${back.project.version}`);
      await p.locator('button:text-is("Export"):not([disabled])').click();
      await p.waitForSelector("[data-testid=download]", { timeout: 480_000 });
      ok("the line to copy stands beside the download", (await p.getByTestId("credit-line").innerText({ timeout: 10_000 }).catch(() => "")) === who);
      const [d] = await Promise.all([p.waitForEvent("download"), p.getByTestId("download").click()]);
      await d.saveAs(O + "kept.mp4"); execFileSync("ffmpeg", ["-v", "error", "-xerror", "-i", O + "kept.mp4", "-f", "null", "-"]);
      const down = sound(O + "kept.mp4"), on = alike(down, heard(v.project.version)), off = alike(down, heard(gone.v.project.version));
      ok("the downloaded film has the music", on > 0.98 && on > off, `${on.toFixed(4)} with, ${off.toFixed(4)} without`);
      throw 0;
    }
    ok("the film has no music", !(await music()).length && !before.credit);
    if (process.env.OFF) {
      ok("the engine has none to add, and the page offers none", before.music_to_add !== true && !(await idea(ADD).count()), `music_to_add ${before.music_to_add}`);
      await p.fill("#ask", ADD); await p.press("#ask", "Enter");
      let v = before; for (let i = 0; i < 60 && v.conversation.length === before.conversation.length; i++) { await p.waitForTimeout(2000); v = await view(); }
      await p.waitForTimeout(5000);
      const said = await p.locator("[data-testid=conversation] li").last().innerText(), answer = said.replace(ADD, "");
      ok("asked for in words, it says so in the customer's language and changes nothing", v.conversation.length > before.conversation.length && v.project.version === before.project.version && /[\u0600-\u06ff]/.test(answer) === AR, said.replace(/\s+/g, " ").slice(0, 300));
      throw 0;
    }
    ok("calm music is suggested", before.music_to_add === true && (await idea(ADD).count()) === 1);
    await idea(ADD).click();
    ok("the suggestion fills the field", (await p.inputValue("#ask")) === ADD);
    const added = await say(ADD), v1 = added.v.project.version, piece = await music();
    ok("the film has music", piece.length > 0 && added.v.project.state !== "failed", `${added.s} s, version ${v1}, ${JSON.stringify(piece[0] ?? null)}`);
    ok("it is not suggested again", !(await idea(ADD).count())); // suggestions stand there only before the first change
    await p.screenshot({ path: O + "added.png", fullPage: true });

    await p.locator('button:text-is("Export"):not([disabled])').click();
    await p.waitForSelector("[data-testid=download]", { timeout: 480_000 });
    const credit = p.getByTestId("credit"), line = await p.getByTestId("credit-line").innerText({ timeout: 10_000 }).catch(() => "");
    ok("beside the download stands whom to name, in the customer's language", /CC BY 4\.0/.test(line) && (await credit.getAttribute("dir")) === (AR ? "rtl" : "ltr"), (await credit.innerText().catch(() => "")).replace(/\s+/g, " "));
    await credit.screenshot({ path: O + "credit.png" }).catch(() => {});
    const [d] = await Promise.all([p.waitForEvent("download"), p.getByTestId("download").click()]);
    await d.saveAs(O + "export.mp4"); execFileSync("ffmpeg", ["-v", "error", "-xerror", "-i", O + "export.mp4", "-f", "null", "-"]);
    const down = sound(O + "export.mp4"), with_ = heard(v1), bare = heard(before.project.version);
    ok("the downloaded film sounds like the preview with music, not like the one before", alike(down, with_) > 0.98 && alike(down, bare) < alike(down, with_), `${alike(down, with_).toFixed(4)} against ${alike(down, bare).toFixed(4)}`);

    const gone = await say(TAKE), v2 = gone.v.project.version;
    ok("'remove the music' takes it out, and the name beside it", !(await music()).length && !gone.v.credit && !(await credit.count()), `${gone.s} s, version ${v2}`);
    ok("without it the film sounds as before", alike(heard(v2), bare) > 0.99, alike(heard(v2), bare).toFixed(4));
    await p.locator('button:has-text("Undo"):not([disabled])').first().click();
    const back = await rest(v2); await p.waitForTimeout(3000);
    ok("undo brings the same piece and the same name back", JSON.stringify(await music()) === JSON.stringify(piece) && back.credit?.line === line, `version ${back.project.version}, ${back.credit?.line}`);
    await p.screenshot({ path: O + "undone.png", fullPage: true });
  } catch (e) { if (e !== 0) { ok("no exception", false, String(e).slice(0, 300)); await p.screenshot({ path: O + "error.png" }).catch(() => {}); } }
  await b.close();
  fs.writeFileSync(O + "result.json", JSON.stringify(rows, null, 1));
  process.exit(rows.every((r) => r.pass) ? 0 : 1);
})();
