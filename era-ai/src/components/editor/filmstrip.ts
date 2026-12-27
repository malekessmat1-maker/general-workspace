"use client";

import { useEffect, useState } from "react";

/**
 * Filmstrip thumbnails and audio waveforms of the editor's source clips, drawn on the video lane. Each source is read
 * once per page (module cache, keyed by URL): thumbnails by seeking a hidden <video> (needs a CORS-readable source;
 * without one the clips just show colour), the waveform by decoding the file's audio once with WebAudio.
 */

export type Thumb = { t: number; url: string };
export const THUMB_H = 40;

const thumbCache = new Map<string, Thumb[]>();
const thumbRuns = new Map<string, Promise<Thumb[]>>();

/** Thumbnails across a source (about 1.5 a second, 10–60), reported as they come in. */
export function loadFilmstrip(src: string, duration: number, onProgress?: (thumbs: Thumb[]) => void): Promise<Thumb[]> {
  const done = thumbCache.get(src);
  if (done) return Promise.resolve(done);
  const running = thumbRuns.get(src);
  if (running) return running;
  const run = (async () => {
    const v = document.createElement("video");
    v.crossOrigin = "anonymous";
    v.muted = true;
    v.preload = "auto";
    v.playsInline = true;
    v.src = src;
    try {
      await new Promise<void>((res, rej) => {
        v.onloadeddata = () => res();
        v.onerror = () => rej(new Error("thumbs"));
      });
      const len = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : duration;
      const count = Math.max(10, Math.min(60, Math.round(len * 1.5)));
      const ratio = (v.videoWidth || 16) / (v.videoHeight || 9);
      const c = document.createElement("canvas");
      c.height = THUMB_H * 2;
      c.width = Math.round(THUMB_H * 2 * ratio);
      const ctx = c.getContext("2d");
      if (!ctx) return [];
      const out: Thumb[] = [];
      for (let i = 0; i < count; i++) {
        const at = Math.min(len - 0.05, ((i + 0.5) / count) * len);
        v.currentTime = at;
        await new Promise<void>((res) => {
          const timer = setTimeout(res, 3000);
          v.onseeked = () => (clearTimeout(timer), res());
        });
        ctx.drawImage(v, 0, 0, c.width, c.height);
        out.push({ t: at, url: c.toDataURL("image/jpeg", 0.65) });
        if (i % 6 === 5 || i === count - 1) onProgress?.([...out]);
      }
      thumbCache.set(src, out);
      return out;
    } catch {
      return [];
    } finally {
      v.removeAttribute("src");
      v.load();
      thumbRuns.delete(src);
    }
  })();
  thumbRuns.set(src, run);
  return run;
}

/** The thumbnail nearest a source time. */
export function thumbAt(thumbs: readonly Thumb[], t: number): Thumb | null {
  if (!thumbs.length) return null;
  let best = thumbs[0];
  for (const x of thumbs) if (Math.abs(x.t - t) < Math.abs(best.t - t)) best = x;
  return best;
}

// ── Waveforms ───────────────────────────────────────────────────────────────

/** Level buckets per second of source in a waveform. */
export const WAVE_PER_SEC = 50;
/** Files bigger than this aren't downloaded just to draw their waveform. */
const WAVE_MAX_BYTES = 250 * 1024 * 1024;

const waveCache = new Map<string, Float32Array | null>();
const waveRuns = new Map<string, Promise<Float32Array | null>>();

/** A source's peak level per 1/WAVE_PER_SEC s (0–1), decoded once; null when it can't be read. */
export function loadWaveform(src: string): Promise<Float32Array | null> {
  if (waveCache.has(src)) return Promise.resolve(waveCache.get(src) ?? null);
  const running = waveRuns.get(src);
  if (running) return running;
  const run = (async () => {
    try {
      const res = await fetch(src);
      if (!res.ok) return null;
      const size = Number(res.headers.get("content-length") ?? 0);
      if (size > WAVE_MAX_BYTES) return null;
      const buf = await res.arrayBuffer();
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      const ctx = new AC();
      try {
        const audio = await ctx.decodeAudioData(buf);
        const step = Math.max(1, Math.floor(audio.sampleRate / WAVE_PER_SEC));
        const n = Math.ceil(audio.length / step);
        const out = new Float32Array(n);
        for (let ch = 0; ch < Math.min(2, audio.numberOfChannels); ch++) {
          const d = audio.getChannelData(ch);
          for (let k = 0; k < n; k++) {
            let m = out[k];
            const end = Math.min(d.length, (k + 1) * step);
            for (let j = k * step; j < end; j += 4) {
              const a = d[j] < 0 ? -d[j] : d[j];
              if (a > m) m = a;
            }
            out[k] = m;
          }
        }
        let max = 0;
        for (const x of out) if (x > max) max = x;
        if (max > 0) for (let k = 0; k < n; k++) out[k] = out[k] / max;
        return out;
      } finally {
        void ctx.close();
      }
    } catch {
      return null;
    } finally {
      waveRuns.delete(src);
    }
  })().then((w) => {
    waveCache.set(src, w);
    return w;
  });
  waveRuns.set(src, run);
  return run;
}

/** Filmstrips and waveforms of every source clip of an edit (by source index), loaded in the background. */
export function useSourceMedia(sources: readonly string[], durations: readonly number[]): { thumbs: Thumb[][]; waves: (Float32Array | null)[] } {
  const [thumbs, setThumbs] = useState<Thumb[][]>(() => sources.map((s) => thumbCache.get(s) ?? []));
  const [waves, setWaves] = useState<(Float32Array | null)[]>(() => sources.map((s) => waveCache.get(s) ?? null));
  const key = sources.join("|");
  const durKey = durations.map((d) => (d ? 1 : 0)).join("");
  useEffect(() => {
    let alive = true;
    sources.forEach((src, i) => {
      if (!durations[i]) return;
      void loadFilmstrip(src, durations[i], (t) => alive && setThumbs((x) => { const y = [...x]; y[i] = t; return y; })).then((t) => alive && setThumbs((x) => { const y = [...x]; y[i] = t; return y; }));
    });
    // One decode at a time: a long source's audio is big.
    void (async () => {
      for (let i = 0; i < sources.length && alive; i++) {
        const w = await loadWaveform(sources[i]);
        if (alive) setWaves((x) => { const y = [...x]; y[i] = w; return y; });
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, durKey]);
  return { thumbs, waves };
}
