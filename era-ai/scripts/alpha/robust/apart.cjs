/* eslint-disable @typescript-eslint/no-require-imports -- run by node as they are, like the stack they drive */
// Two customers of the private stack. What belongs to one is tried by the other, through every door the website has and at the engine itself.
// Then links after signing out, with expired and forged keys. A=alpha1 OWNER_PROJECT=proj_.. B=alpha2
const { open, B, out, rows: begin, PASSWORD } = require(process.env.A + "/lib.cjs");
const fs = require("node:fs"), path = require("node:path"), crypto = require("node:crypto"); const { execFileSync } = require("node:child_process");
const O = out("apart"), { rows, ok } = begin(), HOME = process.env.ERA_STACK_HOME, OWNERS = path.join(HOME, "genesis/projects/owners");
const PID = process.env.OWNER_PROJECT, photo = fs.readFileSync(process.env.PHOTO);
const owner = fs.readdirSync(OWNERS).find((o) => fs.existsSync(path.join(OWNERS, o, "projects", PID)));
const tree = () => { const h = {}; const go = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) go(f); else if (!/audit|\.lock$/.test(e.name)) h[path.relative(OWNERS, f)] = crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex"); } }; go(path.join(OWNERS, owner)); return h; };
const signed = (user, ttl, key) => execFileSync(process.env.PY, ["-c", `
import sys,json; sys.path.insert(0,'${process.env.EPOCH_DIR}/src')
from epoch.api.auth import sign_service_token
import time
k=${key ? JSON.stringify(key) : `json.load(open('${HOME}/secrets.json'))['genesisKey']`}
print(sign_service_token(k,'${user}',ttl_s=300,now=time.time()+(${ttl})))`]).toString().trim();
(async () => {
  const a = await open(null, { profile: "apart-a", email: "alpha1@example.com" }), b = await open(null, { profile: "apart-b", email: "alpha2@example.com" });
  const via = (s) => async (m, u, body, type) => { const r = await s.p.request.fetch(B + "/api/genesis/engine/" + u, { method: m, headers: { origin: B, ...(type ? { "content-type": type } : {}) }, ...(body === undefined ? {} : { data: body }) }); const t = await r.body(); let j = null; try { j = JSON.parse(t); } catch {} return { s: r.status(), j, n: t.length }; };
  const A1 = via(a), B1 = via(b);
  try {
    const mine = (await A1("GET", "projects")).j, his = (await B1("GET", "projects")).j;
    ok("both are signed in; the second customer's list does not hold the first one's film", JSON.stringify(mine).includes(PID) && !JSON.stringify(his).includes(PID));
    // things of the first customer
    const have = {};
    have.word = await A1("POST", "words", { text: "Zamalek Rowing", heard: ["zamalek roing"] }); have.pieces = await A1("POST", "uploads/pieces", { size: 4_000_000, type: "video/mp4", key: "k" + crypto.randomBytes(8).toString("hex") });
    have.style = await A1("POST", "styles/from-edit", { project_id: PID, name: "Mine" }); have.media = await A1("POST", "media?rights=true", photo, "image/jpeg"); have.voice = await A1("POST", "voices", { display_name: "Mine" });
    const small = await A1("POST", "uploads", fs.readFileSync(process.env.SMALL), "video/mp4");
    const id = (x, re) => (JSON.stringify(x.j) || "").match(re)?.[0];
    const I = { word: id(have.word, /w[0-9a-f]{10}/), piece: id(have.pieces, /pc_[0-9a-f]{24}/), style: have.style.j?.profile_id ?? have.style.j?.id ?? id(have.style, /(dna|sty)_\w+/), media: have.media.j?.media_id, voice: have.voice.j?.voice_id, upload: id(small, /up_[0-9a-f]+(\.\w+)?/) };
    fs.writeFileSync(O + "made.json", JSON.stringify({ I, have, small }, null, 1)); console.log(JSON.stringify(I), Object.fromEntries(Object.entries(have).map(([k, v]) => [k, v.s])), small.s);
    const P = "projects/" + PID, tries = [["GET", P], ["GET", P + "/timeline"], ["GET", P + "/versions"], ["GET", P + "/poster"], ["GET", P + "/media/preview_v1.mp4"], ["GET", P + "/media/export_v1.mp4?download=1"], ["GET", P + "/media/early_v1.mp4"], ["POST", P + "/run", {}], ["POST", P + "/cancel", {}],
      ["POST", P + "/revise", { request: "Make the captions red." }], ["POST", P + "/approve", {}], ["POST", P + "/restore", {}], ["POST", P + "/versions/1/use", {}], ["GET", P + "/angles"], ["POST", P + "/angles", {}], ["GET", P + "/angles/1/opening"], ["POST", P + "/angles/1/use", {}], ["POST", P + "/angles/mix", { opening: 1, rest: 1 }], ["GET", P + "/names"], ["POST", P + "/names", { answers: [{ id: "n1", text: "Stolen" }] }], ["DELETE", P], ["DELETE", P + "?purge=true"]];
    if (I.word) tries.push(["PUT", "words/" + I.word, { text: "Stolen" }], ["DELETE", "words/" + I.word]);
    if (I.piece) tries.push(["GET", "uploads/pieces/" + I.piece], ["PUT", `uploads/pieces/${I.piece}/0`, Buffer.alloc(1000), "application/octet-stream"], ["POST", `uploads/pieces/${I.piece}/finish`, {}], ["DELETE", "uploads/pieces/" + I.piece]);
    if (I.style) { const s = "styles/" + I.style; tries.push(["GET", s], ["PATCH", s, { name: "Stolen" }], ["GET", s + "/next"], ["POST", s + "/copy", { name: "Copy" }], ["POST", s + "/main", {}], ["POST", s + "/reset", {}], ["POST", s + "/before", {}], ["POST", s + "/back", {}], ["POST", s + "/forget", { line: "x" }], ["POST", s + "/test", {}], ["DELETE", s]); }
    if (I.media) tries.push(["GET", `media/${I.media}/small`], ["GET", `media/${I.media}/full`], ["PATCH", "media/" + I.media, { description: "Stolen" }], ["DELETE", "media/" + I.media]);
    if (I.voice) tries.push(["POST", `voices/${I.voice}/complete`, { consent_upload_id: "up_0000000000000000.mp4", sample_upload_id: "up_0000000000000000.mp4", sample_text: "a sample text of some length" }], ["DELETE", "voices/" + I.voice], ["DELETE", `voices/${I.voice}?purge=true`]);
    tries.push(["POST", "styles/from-edit", { project_id: PID, name: "Stolen" }], ["POST", "styles", { name: "Stolen", consent: true, project_id: PID }]);
    if (I.upload) tries.push(["POST", "projects", { upload_ids: [I.upload], instruction: "Make a clip" }], ["POST", "references", { upload_id: I.upload, consent: true, rights: true, name: "x" }]);
    if (I.style && I.upload) { const own = await B1("POST", "uploads", fs.readFileSync(process.env.TALK), "video/mp4"); const mineUp = (JSON.stringify(own.j) || "").match(/up_[0-9a-f]+(\.\w+)?/)?.[0]; tries.push(["POST", "projects", { upload_ids: [mineUp], instruction: "Make a clip", dna_profile_id: I.style, run: false }]); }
    await a.p.waitForTimeout(1500);
    const before = tree(), res = [];
    const dir = async (m, u, body, type) => { const r = await fetch("http://127.0.0.1:8123/v1/" + u, { method: m, headers: { authorization: "Bearer " + tokenB, ...(body === undefined ? {} : { "content-type": type || "application/json" }) }, body: body === undefined ? undefined : Buffer.isBuffer(body) ? body : JSON.stringify(body) }); const t = await r.text(); return { s: r.status, n: t.length, t: t.slice(0, 160) }; };
    const uid = JSON.parse(fs.readFileSync(HOME + "/ids.json"))["alpha2@example.com"], tokenB = signed(uid, 0);
    for (const [m, u, body, type] of tries) { const w = await B1(m, u, body, type), d = await dir(m, u, body, type); res.push({ m, u: u.replace(PID, "<film>"), site: w.s, engine: d.s, said: JSON.stringify(w.j)?.slice(0, 140), direct: d.t }); }
    fs.writeFileSync(O + "tries.json", JSON.stringify(res, null, 1));
    const through = res.filter((r) => (r.site < 400) || (r.engine < 400)), odd = res.filter((r) => ![404, 403].includes(r.site) || ![404, 403].includes(r.engine));
    ok(`${res.length} attempts of the second customer on the first one's things, through the website and at the engine: none answered`, !through.length, through.map((r) => `${r.m} ${r.u} ${r.site}/${r.engine}`).join("; "));
    ok("each is told 'not found' or 'not allowed'", !odd.length, odd.map((r) => `${r.m} ${r.u} ${r.site}/${r.engine} ${r.said}`).join("; ").slice(0, 900));
    const after = tree(), changed = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((k) => before[k] !== after[k]);
    ok(`no file of the first customer changed (${Object.keys(before).length} files compared)`, !changed.length, changed.slice(0, 6).join(", "));
    // links
    const film = `projects/${PID}/media/preview_v1.mp4`; const good = await A1("GET", film); ok("the owner's own film link plays", good.s === 200 && good.n > 50000, String(good.s));
    const bare = await fetch(B + "/api/genesis/engine/" + film); ok("the same link without being signed in is refused", bare.status === 401, String(bare.status));
    const T = async (tok) => (await fetch("http://127.0.0.1:8123/v1/" + film, { headers: tok ? { authorization: "Bearer " + tok } : {} })).status;
    const fresh = signed(owner, 0); const codes = { fresh: await T(fresh), expired: await T(signed(owner, -3600)), justExpired: await T(signed(owner, -400)), otherKey: await T(signed(owner, 0, "x".repeat(64))), changed: await T(fresh.slice(0, -3) + "abc"), dev: await T("dev:" + owner), none: await T("") };
    ok("at the engine a fresh key works; an expired, a forged, a changed, a developer's and a missing one do not", codes.fresh === 200 && Object.entries(codes).every(([k, v]) => k === "fresh" || v === 401), JSON.stringify(codes));
    const cookies = (await a.c.cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
    const old = async () => (await fetch(B + "/api/genesis/engine/" + film, { headers: { cookie: cookies } })).status; const was = await old();
    await a.p.goto(B + "/settings"); await a.p.waitForTimeout(3000); const menu = a.p.locator('header button[aria-haspopup], header button[aria-expanded]').last(); await menu.click().catch(() => {}); await a.p.waitForTimeout(600);
    const outBtn = a.p.locator('button:text-is("Sign out"), [role=menuitem]:has-text("Sign out")').first(); const seen = await outBtn.isVisible().catch(() => false); if (seen) { await outBtn.click(); await a.p.waitForTimeout(4000); } await a.p.screenshot({ path: O + "out.png" });
    ok("signing out is offered", seen); const viaPage = (await A1("GET", film)).s, copied = await old();
    ok("after signing out the link is refused in that browser", viaPage === 401, String(viaPage)); ok("a copied session does not open it either after signing out", copied === 401, `before ${was}, after ${copied}`);
  } catch (e) { ok("the run went through", false, String(e.stack).slice(0, 500)); }
  fs.writeFileSync(O + "apart.json", JSON.stringify({ project: PID, rows }, null, 1)); await a.b.close(); await b.b.close();
})();
