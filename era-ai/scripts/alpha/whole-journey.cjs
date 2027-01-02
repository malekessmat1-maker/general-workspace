/* eslint-disable @typescript-eslint/no-require-imports -- run by node as they are, like the stack they drive */
// The whole way of one new customer, recorded: style test, upload with an example, refresh while it is made, questions, one change
// of the type only, undo, redo, a trim by hand, open again in a new browser window, export, download, decode, compare.
//   RAW=interview.mp4 REF=example.mp4 EMAIL=... PROFILE=... [SAYS=ar] [STEP=2 PROJ=...] node whole-journey.cjs     (STEP=2: from the finished edit on)
const { open, B, out, media, rows: begin, hash } = require("./lib.cjs");
const fs = require("node:fs");
const { execSync, execFileSync } = require("node:child_process");
const O = out("journey"), { rows, ok } = begin();
const { RAW, REF } = process.env;
const AR = process.env.SAYS === "ar"; // a customer who writes Egyptian Arabic is answered in it
const SAYS = AR
  ? { film: "اعملّي ريل ٢٨ ثانية زي المثال ده، وحافظ على معنى الكلام.", early: "إيه اللي حصل؟ استخدمت المثال بتاعي؟", asks: ["استخدمت المثال بتاعي في إيه؟", "أنا بس بسأل، متغيرش حاجة", "فين باقي التسجيل بتاعي؟"], type: "كبّر الكلام المكتوب وخليه دهبي بس، وسيب كل القطعات زي ما هي." }
  : { film: "Make a 28-second vertical reel like the reference. Keep the meaning of what is said.", early: "What happened? Did you use my reference?", asks: ["Did you use my reference?", "أنا بس بسأل، متغيرش حاجة", "what happened to the rest of my recording?"], type: "Larger gold captions only. Keep every cut." };
const PROMPT = process.env.PROMPT || SAYS.film, theirs = (a) => !AR || /[\u0600-\u06ff]{3}/.test(a);
const T0 = Date.now(), at = () => Math.round((Date.now() - T0) / 1000);
const times = {};
const sec = (x) => (typeof x === "number" ? x : x.value / x.rate);
const DONE = ["reviewing", "completed", "failed", "cancelled"];
const film = { recordVideo: { dir: O + "video", size: { width: 1360, height: 850 } } };

(async () => {
  let { b, p } = await open(null, film);
  let P = process.env.PROJ;
  const api = (u) => p.evaluate(async (u) => { const r = await fetch("/api/genesis/engine/" + u); return r.json().catch(() => null); }, u);
  const state = async () => { const x = await api("projects/" + P); return (x && x.project) || x || {}; };
  const snap = async () => {
    const q = await state(), M = media(P), e = JSON.parse(fs.readFileSync(M + `v${q.version}.ets.json`));
    const v = e.tracks.filter((t) => t.kind === "video").flatMap((t) => t.items);
    return { version: q.version, films: fs.readdirSync(M).filter((f) => /^preview_v\d+\.mp4$/.test(f)).length, hash: hash(e.tracks), shots: hash(v.map((i) => [i.timeline_start, i.source_in, i.source_out])),
      sound: hash([e.audio, e.tracks.filter((t) => /audio|voice|music/.test(t.kind))]), length: v.reduce((a, i) => a + sec(i.source_out) - sec(i.source_in), 0),
      layers: Object.fromEntries(e.tracks.map((t) => [t.id, hash(t.items)])) };
  };
  const newer = async (v) => { for (let i = 0; i < 400; i++) { const q = await state(); if (q.version > v && DONE.includes(q.state)) break; await p.waitForTimeout(3000); } await p.waitForTimeout(3000); return snap(); };
  const say = async (t) => { const box = p.locator("#ask"); await box.fill(t); await box.press("Enter"); await p.waitForTimeout(4500); return (await p.locator("[data-testid=conversation] li").allInnerTexts()).slice(-1)[0] || ""; };
  const room = async () => { await p.goto(B + "/genesis/" + P); await p.waitForSelector("[data-testid=timeline]", { timeout: 90000 }); await p.waitForTimeout(4000); };
  const shot = (n) => p.screenshot({ path: `${O}${n}.png` });
  try {
    if (process.env.STEP !== "2") {
      // the style test, in the page
      await p.goto(B + "/genesis/style"); await p.waitForTimeout(2500);
      await p.setInputFiles("main input[type=file] >> nth=0", RAW);
      await p.fill("#style-name", "Mine"); await p.locator("[data-testid=consent]").check();
      const start = p.locator('button:has-text("Start the test")');
      await start.click({ timeout: 240000 }); await p.waitForURL(/genesis\/style\/./, { timeout: 120000 });
      let answers = 0;
      for (const until = Date.now() + 420000; Date.now() < until;) {
        if (await p.locator("[data-testid=style-result]").count()) break;
        const pick = p.locator('[data-testid=style-test] button:has-text("This one")').first();
        if (await pick.isEnabled({ timeout: 500 }).catch(() => false)) { if (!answers) await shot("1-style-test"); await pick.click().catch(() => {}); answers++; }
        await p.waitForTimeout(1200);
      }
      times.style = at(); await shot("2-style");
      ok("the style test ends with a saved style", (await p.locator("[data-testid=style-result]").count()) === 1, `${answers} answers, ${times.style} s`);
      // both files and one sentence
      await p.goto(B + "/genesis/new"); await p.waitForTimeout(3000);
      await p.setInputFiles("main input[type=file] >> nth=0", RAW); await p.fill("textarea", PROMPT);
      const st = p.locator("#style"); if (await st.count()) await st.selectOption({ label: "Mine" });
      await p.click('button:has-text("Add an example film")'); await p.waitForTimeout(800);
      await p.locator("[data-testid=reference] input[type=file]").setInputFiles(REF); await p.waitForTimeout(2500);
      await p.locator("[data-testid=reference-rights]").check(); await p.waitForTimeout(1500); await shot("3-asked");
      const sent = Date.now();
      await p.locator("main button[type=submit]").last().dblclick();
      await p.waitForURL((u) => /genesis\/proj_/.test(u.href), { timeout: 420000 }); P = p.url().split("/").pop(); fs.writeFileSync(O + "project", P);
      const all = await api("projects"); ok("pressing twice makes one edit", (all.projects || all).length === 1, (all.projects || all).length);
      await p.waitForTimeout(60000); await p.reload(); await p.waitForTimeout(5000); await shot("4-refreshed");
      ok("after a refresh the page says what is being done", /\w/.test((await p.locator("[data-testid=status-panel],[data-testid=working]").allInnerTexts()).join("")), (await p.locator("[data-testid=status-panel],[data-testid=working]").allInnerTexts()).join(" ").replace(/\s+/g, " ").slice(0, 200));
      const box = p.locator("#ask");
      if (await box.count()) { const a = await say(SAYS.early); ok("asked while it works, it does not claim a film", !/\b0:\d\d\b/.test(a) && theirs(a), a.replace(/\s+/g, " ").slice(0, 250)); await shot("5-asked-early"); }
      for (;;) { const q = await state(); if (DONE.includes(q.state)) { ok("the edit is ready", q.state === "reviewing", q.state + " " + (q.error || "")); break; } if (Date.now() - sent > 3600000) { ok("the edit is ready", false, "an hour"); break; } await p.waitForTimeout(5000); }
      times.edit = Math.round((Date.now() - sent) / 1000);
    }
    await room(); await shot("6-ready");
    const s0 = await snap();
    for (const q of SAYS.asks) {
      const a = await say(q), s = await snap();
      ok("a question changes nothing: " + q, s.hash === s0.hash && s.films === s0.films && s.version === s0.version && theirs(a), a.replace(/\s+/g, " ").slice(0, 400));
    }
    await shot("7-questions");
    let t = Date.now(); await say(SAYS.type); const s1 = await newer(s0.version); times.captions = Math.round((Date.now() - t) / 1000);
    const changed = Object.keys({ ...s0.layers, ...s1.layers }).filter((k) => s0.layers[k] !== s1.layers[k]);
    // in a reel like the example the words are drawn among the graphics: there too only their size and colour may be another
    const ets = (v) => JSON.parse(fs.readFileSync(media(P) + `v${v}.ets.json`)).tracks, flat = (x, at = "") => (x && typeof x === "object" ? Object.entries(x).flatMap(([k, y]) => flat(y, at + "/" + k)) : [[at, x]]);
    const was = new Map(flat(ets(s0.version))), is = new Map(flat(ets(s1.version))), TYPE = /\/params\/(tint|ink_tint|scale|layers\/\d+\/by(\/\d+)?)$/;
    const other = [...new Set([...was.keys(), ...is.keys()])].filter((k) => was.get(k) !== is.get(k) && !TYPE.test(k));
    ok("the type is changed and nothing else", s1.version === s0.version + 1 && s1.shots === s0.shots && s1.sound === s0.sound && !other.length, `${changed.join()}: only size and colour of words${other.length ? ", but also " + other.slice(0, 5).join(", ") : ""}, in ${times.captions} s`); await shot("8-captions");
    await p.locator('button:has-text("Undo")').first().click(); await p.waitForTimeout(7000); ok("undo", (await snap()).hash === s0.hash);
    await p.locator('button:has-text("Redo")').first().click(); await p.waitForTimeout(7000); ok("redo", (await snap()).hash === s1.hash);
    // the longest shot made shorter by hand
    const shots = p.locator('[data-testid=timeline] button[aria-label^="Shots:"]'); let k = 0, wide = 0;
    for (let i = 0, n = await shots.count(); i < n; i++) { const w = (await shots.nth(i).boundingBox()).width; if (w > wide) { wide = w; k = i; } }
    await shots.nth(k).click(); const end = p.locator("[data-testid=part] input[type=range]").nth(1); await end.focus();
    for (let i = 0; i < 12; i++) await p.keyboard.press("ArrowLeft"); await p.waitForTimeout(400);
    const trim = p.locator('[data-testid=part] button:has-text("Trim to")'); const label = await trim.innerText(); await shot("9-by-hand");
    const vs = (await snap()).version; t = Date.now(); await trim.click(); const s2 = await newer(vs); times.trim = Math.round((Date.now() - t) / 1000);
    ok("a trim by hand", s2.length < s1.length - 0.4 && s2.length > s1.length - 2.4, `${label}: ${s1.length.toFixed(2)} -> ${s2.length.toFixed(2)} s, ${times.trim} s`);
    ok("the type is still the changed one", !!s2.layers.genesis_captions && s2.layers.genesis_captions !== s0.layers.genesis_captions);
    // closed and opened again
    await b.close(); ({ b, p } = await open(null, film)); await room(); ok("opened again it is the same edit", (await snap()).hash === s2.hash); await shot("10-again");
    t = Date.now(); await p.locator('button:text-is("Export")').click(); await p.waitForSelector("[data-testid=download]", { timeout: 1200000 }); times.export = Math.round((Date.now() - t) / 1000);
    const [d] = await Promise.all([p.waitForEvent("download"), p.click("[data-testid=download]")]); await d.saveAs(O + "export.mp4"); await shot("11-export");
    const file = O + "export.mp4", q = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height,duration,nb_frames", "-of", "json", file])).streams;
    const v = q.find((x) => x.codec_type === "video"), a = q.find((x) => x.codec_type === "audio");
    ok("the downloaded film decodes without an error", execSync(`ffmpeg -v error -i '${file}' -f null - 2>&1 | wc -l`).toString().trim() === "0", `${v.codec_name} ${v.width}x${v.height} ${v.duration} s, ${v.nb_frames} pictures`);
    ok("it is as long as the timeline", Math.abs(v.duration - s2.length) < 0.15, `${v.duration} and ${s2.length.toFixed(2)}`);
    ok("picture and sound are equally long", a && Math.abs(a.duration - v.duration) < 0.1, a && a.duration);
    const r = execSync(`ffmpeg -hide_banner -i '${file}' -i '${media(P)}preview_v${s2.version}.mp4' -filter_complex "[0:v]scale=270:480[a];[1:v]scale=270:480[b];[a][b]ssim" -an -f null - 2>&1 | grep -o 'All:[0-9.]*'`).toString().trim();
    ok("it is the film that was previewed", Number(r.slice(4)) > 0.93, "SSIM " + r);
    times.project = P;
  } catch (e) { ok("no exception", false, String(e).slice(0, 400)); await shot("error").catch(() => {}); }
  finally { fs.writeFileSync(O + "journey.json", JSON.stringify({ project: P, times, rows }, null, 1)); await b.close(); }
})();
