"use client";

import { PER_SHEET, sheetGrid, stamp } from "@/lib/engines/critic";

/** Waits for the video to show the frame at `t` seconds. */
function seek(video: HTMLVideoElement, t: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const done = () => { video.removeEventListener("seeked", done); video.removeEventListener("error", fail); resolve(); };
    const fail = () => { video.removeEventListener("seeked", done); video.removeEventListener("error", fail); reject(new Error("The video couldn't be read.")); };
    video.addEventListener("seeked", done);
    video.addEventListener("error", fail);
    video.currentTime = t;
  });
}

/**
 * Contact sheets of a finished render (same origin, so the canvas can be read): the frames at `times`, `PER_SHEET`
 * to a sheet, each labelled with its time, as JPEG data URLs about 1024 px across. Runs in the customer's browser.
 */
export async function contactSheets(url: string, times: number[], signal?: AbortSignal): Promise<string[]> {
  const video = document.createElement("video");
  video.muted = true;
  video.preload = "auto";
  video.playsInline = true;
  video.src = url;
  await new Promise<void>((resolve, reject) => {
    video.addEventListener("loadeddata", () => resolve(), { once: true });
    video.addEventListener("error", () => reject(new Error("The video couldn't be loaded.")), { once: true });
  });
  const w = video.videoWidth || 1080, h = video.videoHeight || 1920;
  const sheets: string[] = [];
  try {
    for (let i = 0; i < times.length; i += PER_SHEET) {
      const batch = times.slice(i, i + PER_SHEET);
      const { cols, rows } = sheetGrid(batch.length, w, h);
      const cellW = Math.floor(1024 / cols), cellH = Math.round((cellW * h) / w), label = 28;
      const canvas = document.createElement("canvas");
      canvas.width = cellW * cols;
      canvas.height = (cellH + label) * rows;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#111";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      for (let k = 0; k < batch.length; k++) {
        if (signal?.aborted) throw new Error("Stopped.");
        await seek(video, batch[k]);
        const x = (k % cols) * cellW, y = Math.floor(k / cols) * (cellH + label);
        ctx.drawImage(video, x + 2, y + 2, cellW - 4, cellH - 4);
        ctx.fillStyle = "#fff";
        ctx.font = "600 18px system-ui, sans-serif";
        ctx.fillText(stamp(batch[k]), x + 8, y + cellH + 20);
      }
      sheets.push(canvas.toDataURL("image/jpeg", 0.82));
    }
  } finally {
    video.removeAttribute("src");
    video.load();
  }
  return sheets;
}
