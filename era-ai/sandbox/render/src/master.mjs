/**
 * The six-bus master (ported from Rushes 7.3: src/audio/buses.js and desktop/master.js), used when the spec asks for it
 * (`spec.audioMaster === "six_bus"`). The soundtrack Era already builds (the footage's voice, the music bed, the
 * sound-design cues) is routed onto six buses inside one FFmpeg graph:
 *
 *   A1 dialogue   the footage's sound or the voiceover: 80 Hz high-pass, noise reduction, mud cut, de-ess, 3:1
 *   A2 music      side-chain ducked by A1 (attack never 0 ms), -3.5 dB at 2.2 kHz on the middle only
 *   A3 room tone  silence here (Era has no recorded room tone yet); kept so the graph is the six-bus graph
 *   A4 risers / A5 whooshes / A6 impacts   each cue on the bus its sound belongs to (busOfSfx)
 *
 * then mastered in two passes: loudnorm measured (and measured again under the limiter that leaves the AAC encoder a
 * decibel), then the linear second pass, AAC 256 kb/s, and the finished file measured again (EBU R128, true peak).
 * When the encoder pushed the true peak over -1 dBTP the file is made again with more room (at most four tries).
 *
 * Pure graph builders plus one function that runs FFmpeg through the `run` it is given, so the render keeps one way
 * of starting processes. Nothing here throws on a bad mix: `masterSixBus` answers null and the caller keeps its own
 * single-pass path.
 */
import { AAC_HEADROOM_DB, MIX_PROFILE, busOfSfx, limiterCeiling, linearGain, masterGraph, parseLoudnorm } from "./engines/buses.mjs";

const FMT = "aformat=sample_fmts=flt:channel_layouts=stereo:sample_rates=48000";

/** The sound-design names the render synthesises, by the bus Rushes puts them on. */
export function busOfCue(cue) {
  return busOfSfx(String(cue.sound || cue.id || ""), cue.name ? { name: cue.name, group: cue.group || "" } : null);
}

/**
 * The bus part: six labelled streams [A1]..[A6] from the render's inputs.
 *   base        the label of the voice/footage sound ("0:a", or a silence input)
 *   music       input index of the music bed, or null
 *   cueInputs   [{ index, cues: [{ at, gain? }...], bus }] one entry per input that cues are cut from
 *   bed         the music's pre-level (LUFS) before the bus, as the single-pass path sets it
 */
export function sixBusInputs({ base, music = null, cueInputs = [], duration, bed = -30, fadeIn = 1, musicVolume = 1, preLevelVoice = false }) {
  const parts = [];
  const d = Math.max(0.1, Number(duration) || 0).toFixed(3);
  // The voice and the music are exactly the edit's length: cut when longer, then padded when shorter. In this order: on
  // the renderer's FFmpeg 6.0 a voice even one sample longer than the padding never let the graph end (the render hung).
  const exact = `atrim=duration=${d},apad=whole_dur=${d}`;
  parts.push(`[${base}]${FMT}${preLevelVoice ? ",loudnorm=I=-16:TP=-2" : ""},${exact}[A1]`);
  if (music !== null) {
    const fadeOut = Math.max(0, Number(duration) - 2).toFixed(3);
    parts.push(`[${music}:a]${FMT},loudnorm=I=${bed}:TP=-8,${musicVolume !== 1 ? `volume=${musicVolume.toFixed(3)},` : ""}afade=t=in:d=${fadeIn},afade=t=out:st=${fadeOut}:d=2,${exact}[A2]`);
  } else {
    parts.push(`anullsrc=r=48000:cl=stereo,atrim=duration=${d}[A2]`);
  }
  parts.push(`anullsrc=r=48000:cl=stereo,atrim=duration=${d}[A3]`);
  for (const bus of ["A4", "A5", "A6"]) {
    const mine = [];
    cueInputs.forEach((inp, k) => {
      const cues = inp.cues.filter((c) => String(c.bus || inp.bus || "A6").slice(0, 2) === bus);
      if (!cues.length) return;
      const tag = `${bus.toLowerCase()}i${k}`;
      parts.push(`[${inp.index}:a]${FMT}${inp.preGainDb ? `,volume=${inp.preGainDb}dB` : ""},asplit=${cues.length}${cues.map((_, j) => `[${tag}r${j}]`).join("")}`);
      cues.forEach((c, j) => {
        const g = Number.isFinite(c.gain) && c.gain !== 0 ? `,volume=${Math.min(12, Math.max(-24, c.gain)).toFixed(1)}dB` : "";
        parts.push(`[${tag}r${j}]adelay=delays=${Math.round(c.at * 1000)}:all=1${g}[${tag}c${j}]`);
        mine.push(`[${tag}c${j}]`);
      });
    });
    if (mine.length) parts.push(`${mine.join("")}amix=inputs=${mine.length}:normalize=0:duration=longest,apad=whole_dur=${d},atrim=duration=${d}[${bus}]`);
    else parts.push(`anullsrc=r=48000:cl=stereo,atrim=duration=${d}[${bus}]`);
  }
  return parts;
}

/** The whole graph for one stage ("measure" or "final"), as -filter_complex text. */
export function sixBusGraph(inputs, stage, master) {
  return [...inputs, masterGraph({ inputs: ["A1", "A2", "A3", "A4", "A5", "A6"], stage, master })].join(";\n");
}

/** EBU R128 of a file (integrated, true peak, range), from FFmpeg's ebur128 summary. */
export function parseR128(stderr) {
  const s = String(stderr || "");
  const tail = s.slice(s.lastIndexOf("Summary:"));
  const g = (re) => {
    const m = re.exec(tail);
    return m ? Number(m[1]) : null;
  };
  return { lufs: g(/I:\s*(-?[\d.]+)\s*LUFS/), lra: g(/LRA:\s*(-?[\d.]+)\s*LU/), truePeak: g(/Peak:\s*(-?[\d.]+)\s*dBFS/) };
}

/**
 * Masters `file` in place. `inputArgs` are the FFmpeg input arguments after `-i file` (silence, music, cue sounds),
 * `parts` the bus graph from sixBusInputs. Answers the figures the file was judged on, or null when any step failed
 * (the file is then untouched).
 */
export async function masterSixBus({ ffmpeg, run, file, inputArgs, parts, target = MIX_PROFILE.targetIntegratedLUFS, meta = [] }) {
  const base = ["-nostdin", "-hide_banner", "-loglevel", "info", "-y", "-i", file, ...inputArgs];
  const measure = async (master) => {
    const r = await run(ffmpeg, [...base, "-filter_complex", sixBusGraph(parts, "measure", { ...master, target }), "-map", "[out]", "-f", "null", "-"]);
    return r.code === 0 ? parseLoudnorm(r.stderr) : null;
  };
  const tmp = `${file}.master.mp4`;
  let headroom = AAC_HEADROOM_DB;
  let tpMargin = 0;
  let last = null;
  for (let attempt = 1; attempt <= 4; attempt++) {
    const first = await measure({});
    if (!first || !Number.isFinite(first.input_i)) return null;
    if (first.input_i < -69) return null; // silence: nothing to master, the caller's path handles it
    const ceilingDb = limiterCeiling(linearGain(first, target), { headroom });
    const measured = await measure({ ceilingDb });
    if (!measured) return null;
    const graph = sixBusGraph(parts, "final", { measured, ceilingDb, target, tpMargin });
    const r = await run(ffmpeg, [...base, "-filter_complex", graph, "-map", "0:v?", "-map", "[out]", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-ac", "2", ...meta, "-movflags", "+faststart", tmp]);
    if (r.code !== 0) return null;
    const check = await run(ffmpeg, ["-nostdin", "-hide_banner", "-i", tmp, "-map", "0:a:0", "-af", "ebur128=peak=true", "-f", "null", "-"]);
    const got = parseR128(check.stderr);
    last = { got, attempt, ceilingDb, gainDb: linearGain(measured, target) };
    if (got.truePeak == null || got.truePeak <= MIX_PROFILE.maxTruePeakDbTP) break;
    headroom += 0.7;
    tpMargin = Math.min(3, tpMargin + Math.max(0.4, got.truePeak - MIX_PROFILE.maxTruePeakDbTP + 0.3));
  }
  return last ? { tmp, ...last } : null;
}
