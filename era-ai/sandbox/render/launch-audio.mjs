/**
 * The soundtrack of a launch film, synthesised from its spec: an original score locked to the film's beat grid
 * (bpm and first downbeat), with the sound design baked in on the exact frames the picture moves (a whoosh into each
 * whip, an impact under each slam, clicks under each card, ticks under typing, a shimmer on each logo). No samples,
 * nothing to license, and every cut lands on the music because both come from the same numbers.
 *
 * Pure JavaScript: returns a 48 kHz stereo 16-bit WAV (Buffer). render.mjs mixes it like any music bed (ducked under
 * a voiceover, levelled to -14 LUFS with the rest).
 */

const SR = 48000;
const TAU = Math.PI * 2;

/** A small deterministic noise source (the same film always sounds the same). */
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) / 4294967296) * 2 - 1;
  };
}

const midi = (n) => 440 * 2 ** ((n - 69) / 12);

/** The score's arrangement for each launch style. */
const STYLES = {
  product_launch: { root: 57, kick: "four", snare: "clap", hats: 8, bass: "eighths", pad: 0.5, pluck: 0.35, tick: 0, swing: 0, bright: 0.6 },
  kinetic_reel: { root: 52, kick: "four", snare: "clap", hats: 16, bass: "eighths", pad: 0, pluck: 0, stab: 0.55, tick: 0, swing: 0, bright: 0.85 },
  keynote: { root: 60, kick: "soft", snare: "rim", hats: 8, bass: "whole", pad: 0.65, pluck: 0.5, tick: 0, swing: 0, bright: 0.5 },
  hook_3s: { root: 50, kick: "late", snare: "none", hats: 0, bass: "drone", pad: 0.55, pluck: 0, tick: 0.5, swing: 0, bright: 0.35 },
  logo_sting: { root: 57, kick: "none", snare: "none", hats: 0, bass: "drone", pad: 0.7, pluck: 0, tick: 0, swing: 0, bright: 0.5 },
  brand_film: { root: 55, kick: "bar", snare: "none", hats: 0, bass: "whole", pad: 0.6, piano: 0.55, tick: 0, swing: 0, bright: 0.3 },
  making_of: { root: 58, kick: "boom", snare: "snare", hats: 8, bass: "eighths", pad: 0.35, pluck: 0.45, tick: 0, swing: 0.12, bright: 0.45 },
};

/** i–VI–III–VII in a minor key: semitone offsets of each chord's root and its triad. */
const PROGRESSION = [[0, [0, 3, 7]], [-4, [0, 4, 7]], [3, [0, 4, 7]], [-2, [0, 4, 7]]];

class Track {
  constructor(seconds) {
    this.n = Math.ceil(seconds * SR) + SR;
    this.l = new Float32Array(this.n);
    this.r = new Float32Array(this.n);
  }
  /** Adds fn(t) (seconds since the hit) from `at` for `dur` seconds, panned (-1 left … 1 right). */
  add(at, dur, gain, fn, pan = 0) {
    const a = Math.max(0, Math.round(at * SR));
    const b = Math.min(this.n, Math.round((at + dur) * SR));
    const gl = gain * Math.min(1, 1 - pan), gr = gain * Math.min(1, 1 + pan);
    for (let i = a; i < b; i++) {
      const v = fn((i - a) / SR);
      this.l[i] += v * gl;
      this.r[i] += v * gr;
    }
  }
}

// ── instruments ───────────────────────────────────────────────────────────────

const kick = (soft) => (t) => Math.sin(TAU * (42 * t + (soft ? 55 : 95) / 30 * (1 - Math.exp(-30 * t)))) * Math.exp(-t * (soft ? 9 : 6.5));
function clap(noise) {
  return (t) => {
    let v = 0;
    for (const d of [0, 0.011, 0.022]) if (t >= d) v += noise() * Math.exp(-(t - d) * (d === 0.022 ? 16 : 120));
    return v * 0.7;
  };
}
function snare(noise) {
  let lp = 0;
  return (t) => {
    const n = noise();
    lp += 0.5 * (n - lp);
    return (n - lp) * Math.exp(-t * 17) * 0.9 + Math.sin(TAU * 185 * t) * Math.exp(-t * 28) * 0.5;
  };
}
const rim = (noise) => (t) => (Math.sin(TAU * 1700 * t) * 0.6 + noise() * 0.4) * Math.exp(-t * 90);
function hat(noise) {
  let prev = 0;
  return (t) => {
    const n = noise();
    const v = n - prev;
    prev = n;
    return v * Math.exp(-t * 70) * 0.5;
  };
}
/** A saw through a one-pole low-pass whose cutoff falls (a plucked bass). */
function bassNote(freq, bright) {
  let lp = 0;
  return (t) => {
    const saw = 2 * ((freq * t) % 1) - 1;
    const cut = 0.04 + 0.22 * bright * Math.exp(-t * 9);
    lp += cut * (saw - lp);
    return lp * Math.min(1, t * 400);
  };
}
function padChord(freqs, len, bright) {
  const lps = freqs.map(() => [0, 0, 0]);
  return (t) => {
    const env = Math.min(1, t / 0.35) * Math.min(1, (len - t) / 0.4);
    let v = 0;
    freqs.forEach((f, k) => {
      [-0.11, 0, 0.13].forEach((det, j) => {
        const saw = 2 * ((f * (1 + det / 100) * t + j * 0.33) % 1) - 1;
        lps[k][j] += (0.02 + 0.05 * bright) * (saw - lps[k][j]);
        v += lps[k][j];
      });
    });
    return (v / (freqs.length * 3)) * Math.max(0, env);
  };
}
const pluck = (freq, bright) => (t) => (Math.sin(TAU * freq * t) + 0.35 * bright * Math.sin(TAU * freq * 2 * t) + 0.15 * Math.sin(TAU * freq * 3 * t)) * Math.exp(-t * 7) * Math.min(1, t * 600);
const piano = (freq) => (t) => (Math.sin(TAU * freq * t) * 0.7 + Math.sin(TAU * freq * 2.002 * t) * 0.22 + Math.sin(TAU * freq * 3.01 * t) * 0.08) * Math.exp(-t * 2.2) * Math.min(1, t * 500);
const stab = (freqs) => (t) => (freqs.reduce((v, f) => v + (2 * ((f * t) % 1) - 1), 0) / freqs.length) * Math.exp(-t * 10) * Math.min(1, t * 800);
const tick = (t) => Math.sin(TAU * 3200 * t) * Math.exp(-t * 260);

// ── sound design ──────────────────────────────────────────────────────────────

/** Filtered noise that swells into `at` (the cut) and falls away after it. */
function whoosh(noise, len) {
  let lp = 0, hp = 0;
  return (t) => {
    const p = t / len;
    const env = p < 0.7 ? (p / 0.7) ** 2.2 : Math.exp(-(p - 0.7) * 14);
    const n = noise();
    lp += (0.05 + 0.35 * Math.min(1, p / 0.7)) * (n - lp);
    const out = lp - hp;
    hp += 0.02 * (lp - hp);
    return out * env * 1.6;
  };
}
function impact(noise) {
  let lp = 0;
  return (t) => {
    const n = noise();
    lp += 0.08 * (n - lp);
    return Math.sin(TAU * (38 * t + 2.2 * (1 - Math.exp(-14 * t)))) * Math.exp(-t * 3.2) * 1.1 + lp * Math.exp(-t * 6) * 0.9 + n * Math.exp(-t * 40) * 0.25;
  };
}
const shimmer = (t) => [2093, 2637, 3136, 4186].reduce((v, f, i) => v + Math.sin(TAU * f * t + i) * Math.exp(-t * (1.6 + i * 0.4)), 0) * 0.18 * (1 + 0.3 * Math.sin(TAU * 6 * t));
const pop = (t) => Math.sin(TAU * (1100 - 600 * t) * t) * Math.exp(-t * 45);
const click = (noise) => (t) => (noise() * 0.5 + Math.sin(TAU * 2400 * t) * 0.5) * Math.exp(-t * 220);
function riser(noise, len) {
  let lp = 0;
  return (t) => {
    const p = t / len;
    const n = noise();
    lp += (0.01 + 0.4 * p * p) * (n - lp);
    return (lp * 1.2 + Math.sin(TAU * (200 + 900 * p * p) * t) * 0.15) * p * p;
  };
}
const glitch = (noise) => (t) => Math.sign(Math.sin(TAU * 60 * t)) * noise() * (Math.floor(t * 70) % 2) * Math.exp(-t * 9) * 0.5;

/** Where the picture moves inside a scene (seconds from its start), mirroring the templates' timings at 30 fps. */
function sceneMoves(s, fps) {
  const n = s.items?.length ?? 0;
  const len = (s.end - s.start) * fps;
  const at = (f) => f / fps;
  const out = [];
  const cascade = (first, every) => {
    for (let i = 0; i < n; i++) out.push(["pop", at(first + i * every)]);
  };
  switch (s.kind) {
    case "word_stack": {
      const words = Math.max(1, Math.min(6, n || (s.title ?? "").split(/\s+/).length));
      const per = Math.max(4, Math.floor((len - 6) / words));
      for (let i = 0; i < words; i++) out.push(["hit", at(i * per)]);
      break;
    }
    case "strobe_words":
    case "count_hits":
    case "token_swap": {
      const per = Math.max(s.kind === "token_swap" ? 4 : 3, Math.floor((s.kind === "token_swap" ? len * 0.85 : len) / Math.max(1, n)));
      for (let i = 0; i < Math.max(1, n); i++) out.push([s.kind === "count_hits" ? "impact" : "hit", at(i * per)]);
      break;
    }
    case "countdown": {
      const per = Math.max(5, Math.floor((len * 0.7) / 3));
      for (let i = 0; i < 4; i++) out.push([i < 3 ? "hit" : "impact", at(i * per)]);
      break;
    }
    case "feature_grid":
    case "stat_counter":
      cascade(6, s.kind === "stat_counter" ? 5 : 3);
      break;
    case "bento_grid":
      cascade(4, 2.5);
      break;
    case "checklist":
    case "problem_cross":
    case "timeline_steps":
    case "chat_bubbles": {
      const per = Math.max(4, Math.floor((len * 0.7) / Math.max(1, n)));
      cascade(s.kind === "timeline_steps" || s.kind === "chat_bubbles" ? 4 : 6, per);
      break;
    }
    case "type_on":
    case "terminal":
    case "prompt_generate": {
      const chars = s.kind === "terminal" ? (s.items ?? []).join("").length : (s.title ?? "").length;
      const rate = s.kind === "type_on" ? Math.max(0.6, Math.min(2.2, (len * 0.55) / Math.max(1, chars))) : s.kind === "terminal" ? 0.7 : 0.8;
      for (let c = 0; c < Math.min(chars, 90); c += 2) out.push(["click", at(4 + c * rate)]);
      if (s.kind === "prompt_generate") {
        out.push(["pop", at(4 + chars * 0.8 + 2)]);
        cascade(4 + chars * 0.8 + 4 + 18, 4);
      }
      break;
    }
    case "logo_build":
    case "logo_lockup":
      out.push(["riser_end", 0], ["impact", at(s.kind === "logo_lockup" ? 6 : 8)], ["shimmer", at(s.kind === "logo_lockup" ? 8 : 10)]);
      break;
    case "glass_slab":
    case "logo_end":
    case "url_endcard":
    case "keynote_stage":
      out.push(["shimmer", at(4)]);
      break;
    case "word_slam":
      out.push(["impact", 0], ["glitch", 0]);
      for (let i = 0; i < 4; i++) out.push(["pop", at(6 + i * 2)]);
      break;
    case "glitch_title":
      out.push(["glitch", 0], ["hit", 0]);
      break;
    case "big_number":
    case "kinetic_title":
    case "badge_burst":
    case "spotlight":
      out.push(["hit", 0]);
      break;
    case "cta":
      out.push(["pop", at(12)], ["click", at(38)]);
      break;
    case "before_after":
    case "layers_explode":
    case "editor_timeline":
      out.push(["whoosh_mid", at(8)]);
      break;
    default:
      break;
  }
  return out;
}

/**
 * The WAV for a launch spec: `{ launch, duration, fps }` from the render spec.
 */
export function launchSoundtrack(spec) {
  const launch = spec.launch;
  const fps = spec.fps || 30;
  const dur = spec.duration;
  const style = STYLES[launch.style] ?? STYLES.product_launch;
  const bpm = launch.bpm > 40 && launch.bpm < 220 ? launch.bpm : 120;
  const beat = 60 / bpm;
  const t0 = launch.beat0 || 0;
  const noise = rng(Math.round(bpm * 1000 + dur * 10));
  const music = new Track(dur);
  const fx = new Track(dur);
  const scenes = [...launch.scenes].sort((a, b) => a.start - b.start);

  // Quiet stretches: the music drops out under a blackout or "one more thing".
  const quiet = scenes.filter((s) => s.kind === "blackout" || s.kind === "one_more_thing").map((s) => [s.start, s.end]);
  const isQuiet = (t) => quiet.some(([a, b]) => t >= a - 0.02 && t < b);
  // The intro: the first bar is pads only, drums come in on bar 2 (bar 1 for kinetic reels).
  const drumsFrom = t0 + (launch.style === "kinetic_reel" ? 0 : 4 * beat);
  const lateKickFrom = style.kick === "late" ? (quiet.length ? quiet[quiet.length - 1][1] : dur * 0.45) : 0;
  const outro = Math.max(0, dur - 2 * beat);

  const beats = Math.ceil((dur - t0) / beat) + 1;
  for (let k = 0; k < beats; k++) {
    const t = t0 + k * beat;
    if (t < 0 || t >= dur) continue;
    const bar = Math.floor(k / 4), inBar = k % 4;
    const [chordRoot, triad] = PROGRESSION[bar % 4];
    const root = style.root + chordRoot;
    if (isQuiet(t)) continue;
    const drums = t >= drumsFrom && t < outro + beat;
    // Kick.
    const kickOn =
      (style.kick === "four" && drums) ||
      (style.kick === "soft" && drums) ||
      (style.kick === "late" && t >= lateKickFrom) ||
      (style.kick === "bar" && drums && inBar === 0) ||
      (style.kick === "boom" && drums && inBar === 0);
    if (style.kick === "boom" && drums && inBar === 2) music.add(t + beat / 2, 0.45, 0.75, kick(false));
    if (kickOn) music.add(t, 0.45, style.kick === "soft" || style.kick === "bar" ? 0.55 : 0.85, kick(style.kick === "soft" || style.kick === "bar"));
    // Backbeat.
    if (drums && (inBar === 1 || inBar === 3)) {
      if (style.snare === "clap") music.add(t, 0.3, 0.45, clap(noise));
      else if (style.snare === "snare") music.add(t, 0.3, 0.5, snare(noise));
      else if (style.snare === "rim") music.add(t, 0.1, 0.25, rim(noise), 0.2);
    }
    // Hats.
    if (drums && style.hats) {
      const step = style.hats === 16 ? 4 : 2;
      for (let j = 0; j < step; j++) {
        const sw = j % 2 === 1 ? style.swing * (beat / step) : 0;
        music.add(t + (j * beat) / step + sw, 0.08, j % 2 ? 0.16 : 0.22, hat(noise), j % 2 ? 0.35 : -0.25);
      }
    }
    // Ticking clock (hook): every beat until the drums take over.
    if (style.tick && (style.kick !== "late" || t < lateKickFrom)) music.add(t, 0.05, 0.35 * style.tick, tick, inBar % 2 ? 0.3 : -0.3);
    // Bass.
    const bf = midi(root - 24);
    if (style.bass === "eighths" && t >= drumsFrom) {
      for (let j = 0; j < 2; j++) music.add(t + (j * beat) / 2, beat / 2, 0.42, bassNote(j === 1 && inBar === 3 ? midi(root - 12) : bf, style.bright));
    } else if (style.bass === "whole" && inBar === 0) {
      music.add(t, beat * 4, 0.38, bassNote(bf, style.bright * 0.5));
    } else if (style.bass === "drone" && inBar === 0) {
      music.add(t, beat * 4, 0.3, (x) => Math.sin(TAU * bf * x) * Math.min(1, x * 3) * Math.min(1, (beat * 4 - x) * 3));
    }
    // Pad, a chord a bar.
    if (style.pad && inBar === 0) music.add(t, beat * 4, 0.34 * style.pad, padChord(triad.map((s) => midi(root + s)), beat * 4, style.bright), 0);
    // Plucked arpeggio on eighths.
    if (style.pluck && t >= drumsFrom) {
      for (let j = 0; j < 2; j++) {
        const note = root + 12 + triad[(inBar * 2 + j) % 3] + (j === 1 && inBar === 3 ? 12 : 0);
        music.add(t + (j * beat) / 2, beat * 1.5, 0.12 * style.pluck, pluck(midi(note), style.bright), j ? 0.4 : -0.4);
      }
    }
    // Piano (brand film): a broken chord each bar.
    if (style.piano && inBar === 0) {
      triad.concat([12]).forEach((s, j) => music.add(t + j * beat * 0.5, beat * 3, 0.16 * style.piano, piano(midi(root + 12 + s)), j % 2 ? 0.3 : -0.3));
    }
    // Stabs on downbeats (kinetic).
    if (style.stab && inBar === 0 && drums) music.add(t, beat * 0.5, 0.2 * style.stab, stab(triad.map((s) => midi(root + 12 + s))));
  }

  // Sound design: into every scene, and under every move inside it.
  for (const s of scenes) {
    const enter = s.enter ?? "cut";
    const loud = launch.style === "kinetic_reel" ? 1.15 : 1;
    if (enter === "whip" || enter === "slide_up" || enter === "wipe") fx.add(s.start - 0.35, 0.5, 0.42 * loud, whoosh(noise, 0.5), enter === "whip" ? 0.3 : 0);
    if (enter === "zoom") fx.add(s.start - 0.3, 0.45, 0.4 * loud, whoosh(noise, 0.45));
    if (enter === "flash" || enter === "glitch") fx.add(s.start, 1.2, 0.5 * loud, impact(noise));
    if (enter === "glitch") fx.add(s.start, 0.25, 0.3, glitch(noise));
    for (const [kind, off] of sceneMoves(s, fps)) {
      const at = s.start + off;
      if (at >= dur) continue;
      if (kind === "impact") fx.add(at, 1.4, 0.6 * loud, impact(noise));
      else if (kind === "hit") fx.add(at, 0.5, 0.5 * loud, kick(false));
      else if (kind === "pop") fx.add(at, 0.12, 0.22, pop, 0.15);
      else if (kind === "click") fx.add(at, 0.03, 0.12, click(noise), -0.1);
      else if (kind === "shimmer") fx.add(at, 2.2, 0.28, shimmer, 0);
      else if (kind === "glitch") fx.add(at, 0.25, 0.32, glitch(noise));
      else if (kind === "whoosh_mid") fx.add(at - 0.25, 0.45, 0.3, whoosh(noise, 0.45));
      else if (kind === "riser_end") fx.add(Math.max(0, at - beat * 4), beat * 4, 0.35, riser(noise, beat * 4));
    }
  }
  // A riser into the last scene (the payoff), unless one is already there.
  const last = scenes[scenes.length - 1];
  if (last && !["logo_build", "logo_lockup"].includes(last.kind) && last.start > beat * 4) fx.add(last.start - beat * 4, beat * 4, 0.25, riser(noise, beat * 4));

  // Sidechain: the music ducks a little under each impact/hit so they punch through; a gentle fade out at the end.
  const n = music.n;
  const out = new Int16Array(n * 2);
  let peak = 1e-6;
  const mixL = new Float32Array(n), mixR = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const fadeIn = Math.min(1, t / 0.05);
    const fadeOut = t > dur - 1.2 ? Math.max(0, (dur - t) / 1.2) : 1;
    const q = isQuiet(t) ? 0.06 : 1;
    const g = fadeIn * fadeOut;
    // Quiet stretches are quiet: the sound design drops out with the music (a held breath before the payoff).
    mixL[i] = (music.l[i] * q * 0.8 + fx.l[i] * (q < 1 ? 0.15 : 1)) * g;
    mixR[i] = (music.r[i] * q * 0.8 + fx.r[i] * (q < 1 ? 0.15 : 1)) * g;
    peak = Math.max(peak, Math.abs(mixL[i]), Math.abs(mixR[i]));
  }
  // Soft-clip, then normalise the peak to -1 dBFS (render.mjs levels the loudness).
  const norm = 0.89 / Math.tanh(peak);
  for (let i = 0; i < n; i++) {
    out[i * 2] = Math.round(Math.tanh(mixL[i]) * norm * 32767);
    out[i * 2 + 1] = Math.round(Math.tanh(mixR[i]) * norm * 32767);
  }
  const data = Buffer.from(out.buffer, 0, Math.round(Math.min(n, (dur + 0.05) * SR)) * 4);
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(2, 22);
  header.writeUInt32LE(SR, 24);
  header.writeUInt32LE(SR * 4, 28);
  header.writeUInt16LE(4, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

/**
 * A launch film's voiceover, line by line: each scene's `say` is spoken (the built-in voice, `speak(text, file)`)
 * and placed at its scene's start, or just after the line before it ends, so the words land on their pictures.
 * `run(cmd, args)` → { code, stderr } and `ffmpeg` (a path) are render.mjs's. Returns the file, or null.
 */
export async function launchVoiceover({ spec, dir, ffmpeg, run, speak }) {
  const lines = (spec.launch?.scenes ?? []).filter((s) => typeof s.say === "string" && s.say.trim()).slice(0, 24);
  if (!lines.length) return null;
  const parts = [];
  let free = 0;
  for (const [i, s] of lines.entries()) {
    const file = `${dir}/say-${i}.mp3`;
    if (!(await speak(s.say.trim().slice(0, 190), file).catch(() => false))) continue;
    const probe = await run(ffmpeg, ["-hide_banner", "-i", file]);
    const m = /Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/.exec(probe.stderr ?? "");
    const len = m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 1.5;
    const at = Math.max(s.start + 0.12, free);
    if (at + len > spec.duration - 0.2) continue; // a line that would run past the end is left out
    parts.push({ file, at });
    free = at + len + 0.15;
  }
  if (!parts.length) return null;
  const out = `${dir}/voiceover.mp3`;
  const graph = parts.map((p, i) => `[${i}:a]aformat=channel_layouts=stereo:sample_rates=48000,adelay=delays=${Math.round(p.at * 1000)}:all=1[v${i}]`).join(";")
    + `;${parts.map((_, i) => `[v${i}]`).join("")}amix=inputs=${parts.length}:duration=longest:normalize=0,apad=whole_dur=${spec.duration}[a]`;
  const r = await run(ffmpeg, ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", ...parts.flatMap((p) => ["-i", p.file]), "-filter_complex", graph,
    "-map", "[a]", "-t", String(spec.duration), "-c:a", "libmp3lame", "-b:a", "160k", out]);
  return r.code === 0 ? out : null;
}
