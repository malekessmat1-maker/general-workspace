// The colour looks of Rushes 6.0 (src/engines/grade.mjs, a byte-identical copy of lib/engines/rushes/engine/grade.js)
// as ffmpeg filters: each look, with its skin-tone guardrail, baked into one 33-point .cube file, written once per
// render into the work folder and applied with lut3d. Preview (lib/engines/color.ts) uses the same numbers.
import fs from "node:fs";
import path from "node:path";
import { LOOKS, LUT_SIZE, buildLut } from "./engines/grade.mjs";

export const LUT_LOOKS = Object.keys(LOOKS).filter((k) => k !== "none");

/** The .cube text of a look: red fastest, values 0-1. */
export function cubeOf(look) {
  const lut = buildLut({}, look);
  const lines = [`TITLE "era ${look}"`, `LUT_3D_SIZE ${LUT_SIZE}`, "DOMAIN_MIN 0 0 0", "DOMAIN_MAX 1 1 1"];
  for (let i = 0; i < lut.length; i += 3) lines.push(`${(lut[i] / 255).toFixed(6)} ${(lut[i + 1] / 255).toFixed(6)} ${(lut[i + 2] / 255).toFixed(6)}`);
  return lines.join("\n") + "\n";
}

const written = new Map();
/**
 * The ffmpeg filter for a spec's look, or null (no look, or one this build doesn't know). The .cube goes into `dir`
 * the first time it is asked for.
 */
export function lookFilter(look, dir) {
  if (!look || !LUT_LOOKS.includes(look)) return null;
  const file = path.join(dir, `look-${look}.cube`);
  if (written.get(file) !== true || !fs.existsSync(file)) {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file, cubeOf(look));
    written.set(file, true);
  }
  const sharpen = Number(LOOKS[look].sharpen) || 0;
  const esc = file.replace(/\\/g, "/").replace(/:/g, "\\\\:").replace(/'/g, "");
  return `lut3d=file='${esc}':interp=tetrahedral${sharpen > 0 ? `,unsharp=5:5:${(sharpen * 2).toFixed(2)}:5:5:0` : ""}`;
}
