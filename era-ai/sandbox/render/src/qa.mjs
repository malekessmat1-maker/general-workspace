// Stage B QA (Rushes 6.0, edit/qa6.js section 8) on the finished file: one FFmpeg pass measures what the rules judge,
// and the rules answer violations in the same shape as Stage A (lib/engines/qa.ts). Nothing here changes the file:
// the six-bus master already re-masters loudness until it passes (master.mjs).
//   QA_VIS_03  the picture fills the frame (cropdetect active area >= 0.98)
//   QA_VIS_04  no unintended black (blackdetect) or frozen picture over 2 s (freezedetect)
//   QA_AUD_01  integrated loudness within 1.5 LU of the target, true peak <= -1.0 dBTP, LRA <= 9 (after AAC)
//   QA_AUD_02  the sound starts within 150 ms (leading silence)
import { spawn } from "node:child_process";
import { parseR128 } from "./master.mjs";

export const STAGE_B = {
  activeArea: 0.98, freezeSec: 2, blackSec: 0.1, lufsTolerance: 1.5, truePeak: -1.0, lra: 9, leadingSilenceMs: 150,
};

/** The FFmpeg arguments of the measuring pass (no output file). */
export function measureArgs(file) {
  return [
    "-nostdin", "-hide_banner", "-loglevel", "info", "-i", file,
    "-filter_complex",
    "[0:v]cropdetect=limit=24:round=2:reset=0,blackdetect=d=0.1:pix_th=0.10,freezedetect=n=-60dB:d=2[v];" +
      "[0:a]silencedetect=n=-50dB:d=0.05,ebur128=peak=true[a]",
    "-map", "[v]", "-map", "[a]", "-f", "null", "-",
  ];
}

/** What the measuring pass printed, as facts. `width`/`height` are the frame's. */
export function parseMeasure(stderr, { width, height }) {
  const s = String(stderr || "");
  const crops = [...s.matchAll(/crop=(\d+):(\d+):\d+:\d+/g)];
  const last = crops[crops.length - 1];
  const activeRatio = last ? Math.min(1, (Number(last[1]) * Number(last[2])) / (width * height)) : 1;
  const blacks = [...s.matchAll(/black_start:([\d.]+)\s+black_end:([\d.]+)\s+black_duration:([\d.]+)/g)].map((m) => ({ start: Number(m[1]), end: Number(m[2]), seconds: Number(m[3]) }));
  const freezeStarts = [...s.matchAll(/freeze_start:\s*([\d.]+)/g)].map((m) => Number(m[1]));
  const freezeLens = [...s.matchAll(/freeze_duration:\s*([\d.]+)/g)].map((m) => Number(m[1]));
  const freezes = freezeStarts.map((start, i) => ({ start, seconds: freezeLens[i] ?? null }));
  const firstSilence = /silence_start:\s*(-?[\d.]+)/.exec(s);
  const firstEnd = /silence_end:\s*([\d.]+)/.exec(s);
  const leadingSilenceMs = firstSilence && Number(firstSilence[1]) <= 0.001 && firstEnd ? Math.round(Number(firstEnd[1]) * 1000) : 0;
  return { activeRatio: Math.round(activeRatio * 1000) / 1000, blacks, freezes, leadingSilenceMs, ...parseR128(s) };
}

const v = (ruleId, severity, message, at = null) => ({ ruleId, stage: "B", severity, message, at });

/**
 * The Stage B violations for measured facts. `held`: output seconds where a still hold was intended (a freeze
 * there is not a fault); `target`: the loudness the master aimed at.
 */
export function stageB(facts, { target = -14, held = [] } = {}) {
  const out = [];
  if (facts.activeRatio < STAGE_B.activeArea) out.push(v("QA_VIS_03", "error", `The picture fills ${Math.round(facts.activeRatio * 100)} % of the frame (98 % at least).`));
  const blacks = facts.blacks.filter((b) => b.seconds >= STAGE_B.blackSec);
  if (blacks.length) out.push(v("QA_VIS_04", "error", `${blacks.length} black gap${blacks.length === 1 ? "" : "s"} in the video.`, blacks[0].start));
  const freezes = facts.freezes.filter((f) => !held.some((h) => Math.abs(h - f.start) < 0.5));
  if (freezes.length) out.push(v("QA_VIS_04", "error", `The picture freezes ${freezes.length} time${freezes.length === 1 ? "" : "s"} for over ${STAGE_B.freezeSec} s.`, freezes[0].start));
  if (facts.lufs != null && Math.abs(facts.lufs - target) > STAGE_B.lufsTolerance) out.push(v("QA_AUD_01", "error", `Loudness ${facts.lufs} LUFS (aimed at ${target}).`));
  if (facts.truePeak != null && facts.truePeak > STAGE_B.truePeak) out.push(v("QA_AUD_01", "error", `Peaks reach ${facts.truePeak} dBTP (-1.0 at most).`));
  if (facts.lra != null && facts.lra > STAGE_B.lra) out.push(v("QA_AUD_01", "warning", `Loudness range ${facts.lra} LU (9 at most).`));
  if (facts.leadingSilenceMs > STAGE_B.leadingSilenceMs) out.push(v("QA_AUD_02", "error", `${facts.leadingSilenceMs} ms of silence before the first sound (150 at most).`, 0));
  return out;
}

/**
 * Runs the measuring pass keeping only the lines the parser reads (cropdetect and ebur128 print one per frame).
 * Answers { code, stderr }.
 */
export function measure(ffmpeg, file) {
  return new Promise((resolve, reject) => {
    const p = spawn(ffmpeg, measureArgs(file), { stdio: ["ignore", "ignore", "pipe"] });
    const keep = [];
    let crop = "";
    let rest = "";
    const take = (line) => {
      if (/crop=\d+:\d+:\d+:\d+/.test(line)) crop = line;
      else if (/black_start|freeze_(start|duration)|silence_(start|end)|Summary:|^\s*(I|LRA|Peak):/.test(line)) keep.push(line);
    };
    p.stderr.on("data", (d) => {
      const lines = (rest + d).split(/\r?\n/);
      rest = lines.pop() ?? "";
      lines.forEach(take);
    });
    p.on("error", reject);
    p.on("close", (code) => { take(rest); resolve({ code, stderr: [crop, ...keep].join("\n") }); });
  });
}

/** Measures `file` and judges it. Answers { facts, violations }, or null when FFmpeg could not read it. */
export async function checkExport({ ffmpeg, file, width, height, target = -14, held = [] }) {
  const r = await measure(ffmpeg, file);
  if (r.code !== 0) return null;
  const facts = parseMeasure(r.stderr, { width, height });
  return { facts, violations: stageB(facts, { target, held }) };
}
