/**
 * Plays the editor preview's music bed, sound cues and voiceover alongside the player (which plays the footage's own
 * sound), a 30 s window at a time: each window is mixed offline (OfflineAudioContext), then put on the clock joined to
 * the one before. The plan of the mix (windows, levels, ducking, cues) is lib/engines/audio/preview.ts.
 * A track the browser can't fetch (another site that doesn't allow it) is left out of the preview; the render still has it.
 * Browser only. Shown with the editor engines flag.
 */
import type { RenderSpec } from "../../../sandbox/render/src/types";
import {
  bedCurve, CUE_GAIN, cuesIn, loopOffset, MAKE_AHEAD, mixKey, previewWindows, speechSpans, synthCue, WINDOW_TAIL,
  type PreviewWindow,
} from "@/lib/engines/audio/preview";

const RATE = 48000;
const FADE = 0.03;

type Live = { src: AudioBufferSourceNode; gain: GainNode; k: number };

export class PreviewMixer {
  private ctx: AudioContext | null = null;
  private spec: RenderSpec | null = null;
  private key = "";
  private tracks = new Map<string, Promise<AudioBuffer | null>>();
  private windows = new Map<number, Promise<AudioBuffer | null>>();
  private live: Live[] = [];
  private playing = false;
  private startedAt = 0; // ctx time at which the timeline's 0 s would have played
  private scheduledUpTo = -1;
  private out: GainNode | null = null;

  /** True when the spec has anything for the preview to add. */
  static hasSound(spec: RenderSpec | null): boolean {
    return !!spec && (!!spec.music?.url || !!spec.sfx?.length || !!spec.voiceover?.url);
  }

  setSpec(spec: RenderSpec): void {
    const key = mixKey(spec);
    this.spec = spec;
    if (key === this.key) return;
    this.key = key;
    this.windows.clear();
    if (this.playing) {
      const t = this.now();
      this.stop();
      this.play(t);
    }
  }

  /** The preview's own volume (0 to 1), following the player's. */
  setVolume(v: number): void {
    if (this.out) this.out.gain.value = Math.max(0, Math.min(1, v));
  }

  private context(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext({ sampleRate: RATE, latencyHint: "playback" });
      this.out = this.ctx.createGain();
      this.out.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  private now(): number {
    return this.ctx ? this.ctx.currentTime - this.startedAt : 0;
  }

  private track(url: string | undefined): Promise<AudioBuffer | null> {
    if (!url || !/^(https?:|blob:|\/)/.test(url)) return Promise.resolve(null);
    let p = this.tracks.get(url);
    if (!p) {
      const ctx = this.context();
      p = fetch(url, { mode: "cors", credentials: "same-origin" })
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((b) => ctx.decodeAudioData(b))
        .catch(() => null);
      this.tracks.set(url, p);
    }
    return p;
  }

  /** Window k of the mix, made once per version of the edit. */
  private windowBuffer(w: PreviewWindow): Promise<AudioBuffer | null> {
    let p = this.windows.get(w.k);
    if (!p) {
      p = this.mix(w, this.key);
      this.windows.set(w.k, p);
    }
    return p;
  }

  private async mix(w: PreviewWindow, key: string): Promise<AudioBuffer | null> {
    const spec = this.spec;
    if (!spec) return null;
    const len = Math.max(0.05, w.tailEnd - w.start);
    const off = new OfflineAudioContext(2, Math.ceil(len * RATE), RATE);
    const spans = speechSpans(spec);
    let any = false;

    const music = await this.track(spec.music?.url);
    if (music && music.duration > 0.5) {
      const g = off.createGain();
      g.gain.setValueCurveAtTime(bedCurve(w.start, w.tailEnd, spec.duration, spec.music?.volume, spans), 0, len);
      g.connect(off.destination);
      // Looped from where the track is at this window's start.
      const src = off.createBufferSource();
      src.buffer = music;
      src.loop = true;
      src.connect(g);
      src.start(0, loopOffset(w.start, music.duration));
      any = true;
    }

    const vo = await this.track(spec.voiceover?.url);
    if (vo && vo.duration > w.start) {
      const src = off.createBufferSource();
      src.buffer = vo;
      src.connect(off.destination);
      src.start(0, w.start);
      any = true;
    }

    for (const c of cuesIn(spec.sfx, w.start, w.tailEnd)) {
      const own = c.url ? await this.track(c.url) : null;
      let buf = own;
      if (!buf) {
        const mono = synthCue(c.sound, RATE, Math.round(c.at * 1000) + 1);
        buf = off.createBuffer(1, mono.length, RATE);
        buf.copyToChannel(mono, 0);
      }
      const g = off.createGain();
      g.gain.value = CUE_GAIN * Math.max(0, Math.min(2, c.gain ?? 1));
      g.connect(off.destination);
      const src = off.createBufferSource();
      src.buffer = buf;
      src.connect(g);
      const at = c.at - w.start;
      if (at >= 0) src.start(at);
      else src.start(0, -at);
      any = true;
    }

    if (!any) return null;
    const out = await off.startRendering();
    return key === this.key ? out : null;
  }

  /** Start playing from t seconds of the timeline. */
  play(t: number): void {
    if (!this.spec || !PreviewMixer.hasSound(this.spec)) return;
    const ctx = this.context();
    void ctx.resume();
    this.stop();
    this.playing = true;
    this.startedAt = ctx.currentTime + 0.05 - t;
    const ws = previewWindows(this.spec.duration);
    const k = ws.findIndex((w) => t < w.end) === -1 ? ws.length - 1 : ws.findIndex((w) => t < w.end);
    this.scheduledUpTo = k - 1;
    void this.schedule(ws[k], t);
    this.tick(); // a start near a join asks for the next window at once
  }

  /** Keep the next window made and on the clock (called as the player's frame moves). */
  tick(): void {
    if (!this.playing || !this.spec) return;
    const ws = previewWindows(this.spec.duration);
    const next = ws[this.scheduledUpTo + 1];
    if (next && next.start - this.now() <= MAKE_AHEAD) void this.schedule(next, next.start);
  }

  private async schedule(w: PreviewWindow, from: number): Promise<void> {
    if (w.k <= this.scheduledUpTo) return;
    this.scheduledUpTo = w.k;
    const key = this.key;
    const buf = await this.windowBuffer(w);
    const ctx = this.ctx;
    if (!buf || !ctx || !this.playing || key !== this.key || !this.out) return;
    const when = Math.max(ctx.currentTime + 0.01, this.startedAt + from);
    const begin = Math.max(0, when - this.startedAt - w.start);
    if (begin >= buf.duration) return;
    const gain = ctx.createGain();
    gain.connect(this.out);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(gain);
    const late = when - (this.startedAt + from) > 0.02;
    // In on a short fade when late or mid-window; the window before keeps sounding over its tail until this one is in.
    gain.gain.setValueAtTime(late || begin > 0 ? 0 : 1, when);
    if (late || begin > 0) gain.gain.linearRampToValueAtTime(1, when + FADE);
    src.start(when, begin);
    for (const l of this.live.filter((x) => x.k === w.k - 1)) {
      const joinAt = Math.max(when, this.startedAt + w.start);
      l.gain.gain.setValueAtTime(1, joinAt);
      l.gain.gain.linearRampToValueAtTime(0, joinAt + FADE);
      l.src.stop(Math.min(joinAt + FADE + 0.01, joinAt + WINDOW_TAIL));
    }
    const item: Live = { src, gain, k: w.k };
    this.live.push(item);
    src.onended = () => {
      this.live = this.live.filter((x) => x !== item);
      gain.disconnect();
    };
  }

  stop(): void {
    this.playing = false;
    for (const l of this.live) {
      try { l.src.stop(); } catch { /* already stopped */ }
      l.gain.disconnect();
    }
    this.live = [];
  }

  dispose(): void {
    this.stop();
    void this.ctx?.close();
    this.ctx = null;
    this.out = null;
    this.tracks.clear();
    this.windows.clear();
  }
}
