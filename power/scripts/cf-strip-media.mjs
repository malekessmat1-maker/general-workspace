#!/usr/bin/env node
/**
 * Runs after `opennextjs-cloudflare build` (part of `npm run cf:build`).
 * When NEXT_PUBLIC_MEDIA_BASE is set, the site videos are served from R2 (see src/lib/media.ts), so they are removed
 * from .open-next/assets: they would otherwise be uploaded as Worker static assets for nothing, and a static asset
 * is answered before the Worker, which would bypass the /media/*.mp4|webm redirect in next.config.ts.
 * Without NEXT_PUBLIC_MEDIA_BASE nothing changes (every file is under the 25 MiB per-asset limit).
 */
import { readdir, rm, stat } from "node:fs/promises";
import path from "node:path";

const base = process.env.NEXT_PUBLIC_MEDIA_BASE?.trim();
const dir = path.join(process.cwd(), ".open-next", "assets", "media");
if (!base) {
  console.log("cf-strip-media: NEXT_PUBLIC_MEDIA_BASE not set, videos stay in the Worker assets");
  process.exit(0);
}

async function* walk(d) {
  for (const e of await readdir(d, { withFileTypes: true }).catch(() => [])) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}

let n = 0;
let bytes = 0;
for await (const f of walk(dir)) {
  if (!/\.(mp4|webm)$/i.test(f)) continue;
  bytes += (await stat(f)).size;
  await rm(f);
  n++;
}
console.log(`cf-strip-media: removed ${n} videos (${(bytes / 1048576).toFixed(1)} MB) from the Worker assets; they load from ${base}`);
