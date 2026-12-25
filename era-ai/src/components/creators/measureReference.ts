"use client";

import { frameStats, presetOf, soundOf, type FrameStats, type Preset } from "@/lib/engines/styleclone";

/**
 * A reference video measured in the creator's browser (Rushes' Style Cloner): two small frames a second for the
 * cuts, grade, colours and captions, and the sound decoded once for how busy it is. Nothing leaves the device.
 */
export async function measureReference(file: File, signal?: AbortSignal): Promise<Preset> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.preload = "auto";
  video.playsInline = true;
  video.src = url;
  try {
    await new Promise<void>((resolve, reject) => {
      video.addEventListener("loadeddata", () => resolve(), { once: true });
      video.addEventListener("error", () => reject(new Error(`${file.name} couldn't be read.`)), { once: true });
    });
    const seconds = Number.isFinite(video.duration) && video.duration > 0 ? Math.min(video.duration, 600) : 15;
    const w = 128, h = Math.max(16, Math.round((128 * (video.videoHeight || 1920)) / (video.videoWidth || 1080)));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    const frames: FrameStats[] = [];
    const cuts: number[] = [];
    let prev: Uint8ClampedArray | null = null;
    const step = seconds > 120 ? seconds / 240 : 0.5;
    for (let t = 0; t < seconds - 0.05; t += step) {
      if (signal?.aborted) throw new Error("Stopped.");
      await new Promise<void>((res) => { video.addEventListener("seeked", () => res(), { once: true }); video.currentTime = t; });
      ctx.drawImage(video, 0, 0, w, h);
      const px = ctx.getImageData(0, 0, w, h).data;
      frames.push(frameStats(px, w, h));
      if (prev) {
        let d = 0;
        for (let p = 0; p < px.length; p += 16) d += Math.abs(px[p] - prev[p]) + Math.abs(px[p + 1] - prev[p + 1]) + Math.abs(px[p + 2] - prev[p + 2]);
        if (d / ((px.length / 16) * 3) > 27 && (!cuts.length || t - cuts[cuts.length - 1] >= 0.4)) cuts.push(Math.round(t * 100) / 100);
      }
      prev = new Uint8ClampedArray(px);
    }
    let sound;
    if (file.size <= 300 * 1024 * 1024) {
      try {
        const ac = new OfflineAudioContext(1, 1, 22_050);
        const buf = await ac.decodeAudioData(await file.arrayBuffer());
        sound = soundOf(buf.getChannelData(0), buf.sampleRate);
      } catch {
        // no sound, or a codec this browser can't decode: measured from the picture alone
      }
    }
    return presetOf({ name: file.name, seconds, cuts, frames, sound });
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}
