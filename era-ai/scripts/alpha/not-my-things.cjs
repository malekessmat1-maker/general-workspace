/* eslint-disable @typescript-eslint/no-require-imports -- run by node as they are, like the stack they drive */
// One customer's upload, example, style and photo used in another customer's NEW edit, and every address that gives a file away. Nothing may pass, and nothing may tell that it exists.
//   PROJ=<a finished edit of A> UPLOAD=<a video> PHOTO=<a picture> EMAIL=A PROFILE=a EMAIL2=B PROFILE2=b node scripts/alpha/not-my-things.cjs     (A has at least one example and one style)
const { open, out, rows: begin } = require("./lib.cjs"); const fs = require("node:fs");
const O = out("not-my-things"), { rows, ok } = begin(), { PROJ, UPLOAD, PHOTO, EMAIL2, PROFILE2 } = process.env;
const call = (p) => (u, m = "GET", body, raw) => p.evaluate(async ([u, m, body, raw]) => {
  const r = await fetch("/api/genesis/engine/" + u, { method: m, headers: raw ? { "content-type": raw } : body ? { "content-type": "application/json" } : {}, body: raw ? Uint8Array.from(atob(body), (c) => c.charCodeAt(0)) : body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let d = null; try { d = JSON.parse(t); } catch { /* a file */ } return { status: r.status, data: d, bytes: t.length };
}, [u, m, body, raw]);
(async () => {
  let b, p;
  try {
    ({ b, p } = await open()); const a = call(p);
    const up = await a("uploads", "POST", fs.readFileSync(UPLOAD).toString("base64"), "video/mp4"), photo = await a("media?rights=true", "POST", fs.readFileSync(PHOTO).toString("base64"), "image/png");
    const refs = (await a("references")).data, styles = (await a("styles")).data; const ref = (refs.references ?? refs)[0]?.reference_id, style = (styles.styles ?? styles)[0]?.profile_id;
    const mine = { upload: up.data?.upload_id, ref, style, photo: photo.data?.media_id ?? photo.data?.asset_id ?? photo.data?.id };
    ok("A has an upload, an example, a style and a photo", Object.values(mine).every(Boolean), JSON.stringify(mine)); await b.close();
    ({ b, p } = await open(null, { profile: PROFILE2, email: EMAIL2 })); const o = call(p); const before = (await o("projects")).data.length;
    const own = (await o("uploads", "POST", fs.readFileSync(UPLOAD).toString("base64"), "video/mp4")).data.upload_id;
    const no = async (what, u, m, body) => { const r = await o(u, m, body); ok(what, r.status >= 400 && r.status < 500 && !JSON.stringify(r.data).includes(PROJ), `${r.status} ${r.data?.error ?? ""}`); return r; };
    await no("A's upload in B's new edit", "projects", "POST", { upload_ids: [mine.upload], instruction: "Make a short clip" });
    await no("A's upload beside B's own", "projects", "POST", { upload_ids: [own, mine.upload], instruction: "Make a short clip" });
    await no("A's example in B's new edit", "projects", "POST", { upload_ids: [own], instruction: "Make it like my example", reference_id: mine.ref });
    await no("A's style in B's new edit", "projects", "POST", { upload_ids: [own], instruction: "Make a short clip", dna_profile_id: mine.style });
    await no("A's upload for B's style test", "styles", "POST", { name: "x", context: "", consent: true, upload_id: mine.upload });
    await no("A's edit for B's style test", "styles", "POST", { name: "x", context: "", consent: true, project_id: PROJ });
    await no("the look of A's edit as B's style", "styles/from-edit", "POST", { project_id: PROJ });
    await no("A's upload as B's example", "references", "POST", { upload_id: mine.upload, rights: true });
    for (const f of [`media/${mine.photo}/small`, `media/${mine.photo}/full`, `projects/${PROJ}/media/preview_v1.mp4`, `projects/${PROJ}/media/export_v1.mp4`, `projects/${PROJ}/poster`, `projects/${PROJ}/timeline`, `projects/${PROJ}/versions`]) await no("A's file at " + f.split("/").filter((x) => x !== PROJ && x !== mine.photo).join("/"), f);
    await no("A's photo renamed by B", `media/${mine.photo}`, "PATCH", { description: "x" }); await no("A's photo deleted by B", `media/${mine.photo}`, "DELETE"); await no("A's example deleted by B", `references/${mine.ref}`, "DELETE");
    const same = async (x, y) => { const [r, s] = [await o(x), await o(y)]; return r.status === s.status && JSON.stringify(r.data) === JSON.stringify(s.data); };
    ok("somebody else's edit and one that never was give the same answer", await same("projects/" + PROJ, "projects/proj_000000000000000f"));
    const lists = JSON.stringify([(await o("projects")).data, (await o("references")).data, (await o("styles")).data, (await o("media")).data]); ok("none of it is in B's lists", !Object.values(mine).some((x) => x && lists.includes(x)) && !lists.includes(PROJ));
    ok("B got no edit out of it", (await o("projects")).data.length === before, String(before));
  } catch (e) { ok("no exception", false, String(e).slice(0, 300)); }
  finally { fs.writeFileSync(O + "result.json", JSON.stringify(rows, null, 1)); await b?.close(); }
})();
