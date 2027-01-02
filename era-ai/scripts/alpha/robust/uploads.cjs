/* eslint-disable @typescript-eslint/no-require-imports -- run by node as they are, like the stack they drive */
// Two customers each send four recordings at the same moment through the website, in pieces, the same file from two pages at once,
// with connections that break in the middle. Every recording must arrive once, whole, and with its owner.
const { open, B, out, rows: begin } = require(process.env.A + "/lib.cjs");
const fs = require("node:fs"), path = require("node:path"), crypto = require("node:crypto"), http = require("node:http");
const O = out("uploads"), { rows, ok } = begin(), HOME = process.env.ERA_STACK_HOME, M = process.env.MEDIA + "/";
const FILES = ["squat", "cardio", "childfree", "pastry"].map((f) => M + f + ".mp4"), ids = JSON.parse(fs.readFileSync(HOME + "/ids.json"));
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex"), PIECE = 3 << 20;
(async () => {
  const people = [];
  for (const [prof, email] of [["apart-a", "alpha1@example.com"], ["apart-b", "alpha2@example.com"]]) { const s = await open(null, { profile: prof, email }); const c = (await s.c.cookies()).map((x) => `${x.name}=${x.value}`).join("; "); await s.b.close(); people.push({ email, cookie: c }); }
  const errs = {}; let broken = 0, refusedPlace = 0, lostLooks = 0;
  const call = (who, m, u, body, type, cut) => new Promise((res) => { const b = body === undefined ? null : Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body));
    const r = http.request(B + "/api/genesis/engine/" + u, { method: m, headers: { cookie: who.cookie, origin: B, ...(b ? { "content-type": type || "application/json", "content-length": b.length } : {}) } }, (x) => { const d = []; x.on("data", (y) => d.push(y)); x.on("end", () => { let j = null; try { j = JSON.parse(Buffer.concat(d)); } catch {} res({ s: x.statusCode, j }); }); x.on("error", () => res({ s: 0 })); });
    r.on("error", (e) => { errs[e.code] = (errs[e.code] || 0) + 1; res({ s: 0 }); }); if (cut) { r.write(b.subarray(0, b.length >> 1)); setTimeout(() => { broken++; r.destroy(); }, 60); } else r.end(b ?? undefined); });
  async function page(who, file, key, n) { const buf = fs.readFileSync(file); let st = await call(who, "POST", "uploads/pieces", { size: buf.length, type: "video/mp4", key }); if (st.s >= 400) return { s: st.s, j: st.j, at: "start" };
    let { piece_id, at } = st.j, k = 0; while (at < buf.length && k++ < 400) { const cut = crypto.randomInt(5) === 0; const r = await call(who, "PUT", `uploads/pieces/${piece_id}/${at}`, buf.subarray(at, at + PIECE), "application/octet-stream", cut); if (r.s === 200) at = r.j.at; else { if (r.s === 409) refusedPlace++; await new Promise((z) => setTimeout(z, 80)); let l = { s: 0 }; for (let q = 0; q < 8 && !l.s; q++) { l = await call(who, "GET", "uploads/pieces/" + piece_id); if (!l.s) { lostLooks++; await new Promise((z) => setTimeout(z, 250)); } } if (l.s === 200) at = l.j.at; else return { s: l.s, j: l.j, at: "look" }; } }
    for (let i = 0; i < 60; i++) { const f = await call(who, "POST", `uploads/pieces/${piece_id}/finish`, {}); if (f.s === 409) { await new Promise((z) => setTimeout(z, 1000)); continue; } return { ...f, file, email: who.email, page: n }; } return { s: 409, at: "finish" }; }
  const jobs = []; for (const who of people) for (const f of FILES) { const key = "k" + crypto.randomBytes(8).toString("hex"); jobs.push(page(who, f, key, 1)); if (f.includes("squat") || f.includes("pastry")) jobs.push(page(who, f, key, 2)); }
  const T = Date.now(), res = await Promise.all(jobs); fs.writeFileSync(O + "answers.json", JSON.stringify(res, null, 1));
  const bad = res.filter((r) => r.s !== 201); ok(`${res.length} pages sent 8 recordings at once and all got through`, !bad.length, `${Math.round((Date.now() - T) / 1000)} s, ${broken} connections broken, ${refusedPlace} pieces told where to go on, ${lostLooks} questions lost ${JSON.stringify(errs)}; ${bad.map((b) => `${b.s} ${b.at || ""} ${JSON.stringify(b.j)}`).join("; ").slice(0, 400)}`);
  const good = res.filter((r) => r.s === 201), want = new Map(FILES.map((f) => [f, sha(fs.readFileSync(f))])); let whole = 0, wrong = []; const names = new Set();
  const all = []; const go = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) go(f); else if (e.name.startsWith("up_")) all.push(f); } }; go(HOME + "/genesis/projects"); if (fs.existsSync(HOME + "/genesis/uploads")) go(HOME + "/genesis/uploads");
  for (const r of good) { const f = all.find((x) => path.basename(x).startsWith(r.j.upload_id)); names.add(r.email + r.j.upload_id); if (f && f.includes(ids[r.email]) && sha(fs.readFileSync(f)) === want.get(r.file)) whole++; else wrong.push([r.email, r.file, f]); }
  ok("each arrived bit for bit, in its owner's folder", whole === good.length && good.length > 0, `${whole} of ${good.length} ${JSON.stringify(wrong).slice(0, 300)}`);
  ok("a file sent from two pages is there once", names.size === 8, `${names.size} recordings`);
  const other = good.find((r) => r.email === people[0].email); const steal = await call(people[1], "POST", "projects", { upload_ids: [other.j.upload_id], instruction: "Make a clip" }); ok("one customer cannot start a film with the other's recording", steal.s === 404, String(steal.s) + JSON.stringify(steal.j));
  fs.writeFileSync(O + "uploads.json", JSON.stringify({ rows, uploads: good.map((r) => [r.email, r.j.upload_id]) }, null, 1));
})();
