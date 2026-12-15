#!/usr/bin/env node
/**
 * The lighting pack for 3D animated scenes (src/lib/engines/anim/hdri.ts): downloads each look's 1k HDR from
 * Poly Haven (every asset there is CC0), checks it against Poly Haven's own checksum and saves it as
 * public/packs/hdri/<id>.hdr (not committed). With --upload it then puts each file in the era-media R2 bucket at
 * packs/hdri/<id>.hdr through wrangler (run `npx wrangler login` once first). Works the same on macOS and Windows.
 *
 *   node scripts/fetch-hdri-pack.mjs            # download only (local dev serves them from public/)
 *   node scripts/fetch-hdri-pack.mjs --upload   # download, then upload to era-media
 *   R2_BUCKET=other-bucket node scripts/fetch-hdri-pack.mjs --upload
 */
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "public", "packs", "hdri");
const upload = process.argv.includes("--upload");
const bucket = process.env.R2_BUCKET || "era-media";

// The catalog is TypeScript; read the id/source pairs straight from it so there is one list.
const catalog = await readFile(path.join(root, "src", "lib", "engines", "anim", "hdri.ts"), "utf8");
const looks = [...catalog.matchAll(/\{ id: "([a-z0-9-]+)", label: "[^"]*", source: "([a-z0-9_]+)"/g)].map((m) => ({ id: m[1], source: m[2] }));
if (!looks.length) throw new Error("no lighting looks found in hdri.ts");

const UA = { "User-Agent": "era-hdri-pack/1.0" };
await mkdir(out, { recursive: true });
let failed = 0;
for (const { id, source } of looks) {
  const file = path.join(out, `${id}.hdr`);
  try {
    const files = await fetch(`https://api.polyhaven.com/files/${source}`, { headers: UA }).then((r) => {
      if (!r.ok) throw new Error(`Poly Haven has no asset "${source}" (HTTP ${r.status})`);
      return r.json();
    });
    const hdr = files?.hdri?.["1k"]?.hdr;
    if (!hdr?.url) throw new Error(`"${source}" has no 1k HDR`);
    const have = await stat(file).catch(() => null);
    let body = have && have.size === hdr.size ? await readFile(file) : null;
    if (!body || (hdr.md5 && createHash("md5").update(body).digest("hex") !== hdr.md5)) {
      const r = await fetch(hdr.url, { headers: UA });
      if (!r.ok) throw new Error(`download failed (HTTP ${r.status})`);
      body = Buffer.from(await r.arrayBuffer());
      if (hdr.md5 && createHash("md5").update(body).digest("hex") !== hdr.md5) throw new Error("checksum does not match");
      await writeFile(file, body);
    }
    console.log(`ok ${id} <- ${source} (${(body.length / 1048576).toFixed(1)} MB)`);
    if (upload) {
      const args = ["wrangler", "r2", "object", "put", `${bucket}/packs/hdri/${id}.hdr`, "--file", file, "--remote",
        "--content-type", "image/vnd.radiance", "--cache-control", "public, max-age=31536000, immutable"];
      const res = spawnSync("npx", args, { stdio: "inherit", cwd: root, shell: process.platform === "win32" });
      if (res.status !== 0) throw new Error("upload failed (is wrangler logged in? run: npx wrangler login)");
      console.log(`uploaded ${bucket}/packs/hdri/${id}.hdr`);
    }
  } catch (e) {
    failed++;
    console.error(`FAILED ${id} (${source}): ${e instanceof Error ? e.message : e}`);
  }
}
console.log(failed ? `${failed} of ${looks.length} failed` : `all ${looks.length} lighting looks ready${upload ? ` in ${bucket}` : ""}`);
process.exit(failed ? 1 : 0);
