#!/usr/bin/env node
/**
 * Runs after `opennextjs-cloudflare build` (part of `npm run cf:build`). On Cloudflare the heavy media folders are
 * served from the public era-media R2 bucket (next.config.ts redirects /hero, /looks, /reel, /samples, /stock there),
 * so they are removed from .open-next/assets: a static asset is answered before the Worker and would bypass the
 * redirect, and ~110 MB of uploads per deploy is wasted. NEXT_PUBLIC_MEDIA_BASE=off keeps them as Worker assets.
 */
import { rm, stat } from "node:fs/promises";
import path from "node:path";

const DIRS = ["hero", "looks", "reel", "samples", "stock", "packs"];
if (process.env.NEXT_PUBLIC_MEDIA_BASE?.trim() === "off") {
  console.log("cf-strip-media: NEXT_PUBLIC_MEDIA_BASE=off, media stays in the Worker assets");
  process.exit(0);
}
const assets = path.join(process.cwd(), ".open-next", "assets");
for (const d of DIRS) {
  const p = path.join(assets, d);
  if (await stat(p).catch(() => null)) {
    await rm(p, { recursive: true, force: true });
    console.log(`cf-strip-media: removed assets/${d} (served from R2)`);
  }
}
