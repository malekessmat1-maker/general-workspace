import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildRenderSpec, parsePlan } from "../src/lib/render/spec.ts";
import { applyLaunchBrand, readLaunchLogo } from "../src/lib/render/launch-brand.ts";
import { logoAspect, logoInfo } from "../sandbox/render/src/brandLogo.mjs";

// Launch films in the creator's brand kit: their logo (checked), its shape, and their headline font on the name.

const planText = readFileSync(new URL("./fixtures/launch-keynote-plan.json", import.meta.url), "utf8");
const widePng = new Uint8Array(readFileSync(new URL("./fixtures/logo-wide.png", import.meta.url)));

function launchSpec() {
  const parsed = parsePlan(planText);
  assert.ok(parsed.ok);
  return buildRenderSpec({ plan: parsed.plan, kind: "caption_only", aspect: "16:9", hasFootage: false });
}

test("brand logo: PNG, JPEG and WebP are read with their size; SVG, HTML and junk are refused", () => {
  assert.deepEqual(logoInfo(widePng), { type: "png", width: 400, height: 100 });
  assert.equal(logoAspect(logoInfo(widePng)), 4);
  // A baseline JPEG: SOI, an APP0 segment, then SOF0 with height 50 and width 120.
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x00, 0x32, 0x00, 0x78, 0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01]);
  assert.deepEqual(logoInfo(jpeg), { type: "jpeg", width: 120, height: 50 });
  // A lossless WebP (VP8L) of 64 × 32.
  const v = (64 - 1) | ((32 - 1) << 14);
  const webp = new Uint8Array(30);
  webp.set([...Buffer.from("RIFF"), 22, 0, 0, 0, ...Buffer.from("WEBPVP8L"), 10, 0, 0, 0, 0x2f, v & 0xff, (v >> 8) & 0xff, (v >> 16) & 0xff, (v >>> 24) & 0xff]);
  assert.deepEqual(logoInfo(webp), { type: "webp", width: 64, height: 32 });
  const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><rect width="10" height="10"/></svg>');
  assert.equal(logoInfo(svg), null);
  assert.equal(logoInfo(new TextEncoder().encode("<!doctype html><html><body>hi</body></html>")), null);
  assert.equal(logoInfo(new Uint8Array(4)), null);
  assert.equal(logoAspect({ type: "png", width: 10000, height: 1 }), 8); // kept to what the templates lay out
  assert.equal(logoAspect({ type: "png", width: 1, height: 10000 }), 0.25);
});

test("brand kit: the kit's logo, its shape and the headline font go onto a launch film", () => {
  const spec = launchSpec();
  const out = applyLaunchBrand(spec, { fontFamily: "Bebas Neue", logo: { url: "https://files.example/brand/u1/logo-a.png?sig=1", aspect: 4 } });
  assert.equal(out.launch?.brand.logo, "https://files.example/brand/u1/logo-a.png?sig=1");
  assert.equal(out.launch?.brand.logoAspect, 4);
  assert.equal(out.launch?.brand.wordmarkFont, "anton");
  assert.equal(out.launch?.brand.watermark, spec.duration >= 10);
  // The colours, the style's font and the scenes are the plan's own.
  assert.deepEqual(out.launch?.brand.colors, spec.launch?.brand.colors);
  assert.equal(out.launch?.brand.font, spec.launch?.brand.font);
  assert.deepEqual(out.launch?.scenes, spec.launch?.scenes);
});

test("brand kit: a plan can't bring its own logo; no kit logo means the name's own mark", () => {
  const spec = launchSpec();
  const planted = { ...spec, launch: { ...spec.launch!, brand: { ...spec.launch!.brand, logo: "https://evil.example/x.svg", logoFile: "../../etc/passwd", watermark: true } } };
  for (const kit of [null, { fontFamily: "Inter" }, { fontFamily: "Inter", logo: { url: "http://plain.example/logo.png", aspect: 1 } }]) {
    const out = applyLaunchBrand(planted, kit);
    assert.equal(out.launch?.brand.logo, undefined);
    assert.equal(out.launch?.brand.logoFile, undefined);
    assert.equal(out.launch?.brand.watermark, undefined);
  }
  assert.equal(applyLaunchBrand(planted, { fontFamily: "Inter" }).launch?.brand.wordmarkFont, "inter");
  assert.equal(applyLaunchBrand(planted, { fontFamily: "Comic Sans" }).launch?.brand.wordmarkFont, undefined);
});

test("brand kit: logo stings and short films carry no corner logo; edits of footage are left alone", () => {
  const spec = launchSpec();
  const logo = { url: "https://files.example/l.png", aspect: 1 };
  assert.equal(applyLaunchBrand({ ...spec, launch: { ...spec.launch!, style: "logo_sting" } }, { logo }).launch?.brand.watermark, false);
  assert.equal(applyLaunchBrand({ ...spec, duration: 8 }, { logo }).launch?.brand.watermark, false);
  const edit = { ...spec, launch: undefined };
  assert.equal(applyLaunchBrand(edit, { logo }), edit);
});

test("brand kit: the stored logo is read and checked before it is signed", async () => {
  const signed: string[] = [];
  const d = (bytes: Uint8Array | null) => ({ read: async () => bytes, signedUrl: async (k: string) => (signed.push(k), `https://r2.example/${k}?X-Amz-Signature=abc`) });
  assert.deepEqual(await readLaunchLogo("brand/u1/logo-a.png", d(widePng)), { url: "https://r2.example/brand/u1/logo-a.png?X-Amz-Signature=abc", aspect: 4 });
  assert.equal(await readLaunchLogo("brand/u1/logo-b.png", d(new TextEncoder().encode("<svg/>"))), null);
  assert.equal(await readLaunchLogo("brand/u1/logo-c.png", d(new Uint8Array(2_000_001))), null);
  assert.equal(await readLaunchLogo("brand/u1/logo-d.png", d(null)), null);
  assert.equal(await readLaunchLogo(null, d(widePng)), null);
  assert.equal(await readLaunchLogo("brand/u1/logo-e.png", { read: async () => { throw new Error("down"); }, signedUrl: async () => "https://x" }), null);
  assert.deepEqual(signed, ["brand/u1/logo-a.png"]); // only a checked logo gets an address
});
