/**
 * Renders a timeline edit to a video file in the browser: the source plays clip by clip into a
 * canvas (with the text overlays drawn on top) while MediaRecorder captures the canvas and the
 * source audio. The recorder pauses during each seek, so cuts are clean. Runs in real time.
 * Client-only.
 */
import { type Edit, type TextItem, clipStarts, textsAt } from "@/lib/timeline";

const MIME_CANDIDATES = [
  "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
  "video/mp4",
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm",
];

export function exportSupported(): boolean {
  return typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && typeof HTMLCanvasElement.prototype.captureStream === "function";
}

function pickMime(): string | undefined {
  return MIME_CANDIDATES.find((m) => MediaRecorder.isTypeSupported?.(m));
}

/** Draw overlay text the same way the preview shows it (sizes are fractions of frame height). */
export function drawTexts(ctx: CanvasRenderingContext2D, texts: readonly TextItem[], w: number, h: number) {
  const size = Math.round(h * 0.065);
  ctx.save();
  ctx.font = `800 ${size}px "Inter Display", Inter, ui-sans-serif, system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = size * 0.35;
  ctx.shadowOffsetY = size * 0.06;
  for (const x of texts) {
    const lines = wrap(ctx, x.text, w * 0.86);
    const lh = size * 1.12;
    const centre = x.position === "top" ? h * 0.14 : x.position === "middle" ? h * 0.5 : h * 0.84;
    const y0 = centre - ((lines.length - 1) * lh) / 2;
    lines.forEach((line, i) => ctx.fillText(line, w / 2, y0 + i * lh));
  }
  ctx.restore();
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > max && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

/** Resolves on the event, or after `timeoutMs` so a missed event can't stall the export. */
const once = (el: HTMLMediaElement, event: string, timeoutMs = 4000) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, timeoutMs);
    el.addEventListener(event, () => (clearTimeout(timer), resolve()), { once: true });
  });

export async function exportEdit(
  src: string,
  edit: Edit,
  { onProgress, signal }: { onProgress?: (p: number) => void; signal?: AbortSignal } = {},
): Promise<{ blob: Blob; extension: "mp4" | "webm" }> {
  if (!exportSupported()) throw new Error("This browser can’t export video. Try the latest Chrome, Edge, Firefox or Safari.");
  const mimeType = pickMime();
  const video = document.createElement("video");
  video.crossOrigin = "anonymous";
  video.playsInline = true;
  video.preload = "auto";
  video.src = src;
  Object.assign(video.style, { position: "fixed", left: "-9999px", top: "0", width: "2px", height: "2px", opacity: "0" });
  document.body.appendChild(video);
  const audio = new AudioContext();
  try {
    await new Promise<void>((resolve, reject) => {
      video.addEventListener("loadedmetadata", () => resolve(), { once: true });
      video.addEventListener("error", () => reject(new Error("The video couldn’t be loaded for export.")), { once: true });
    });
    const scale = Math.min(1, 1920 / Math.max(video.videoWidth, video.videoHeight));
    const w = Math.round((video.videoWidth * scale) / 2) * 2;
    const h = Math.round((video.videoHeight * scale) / 2) * 2;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;

    const source = audio.createMediaElementSource(video);
    const dest = audio.createMediaStreamDestination();
    source.connect(dest);
    await audio.resume();

    const stream = new MediaStream([...canvas.captureStream(30).getVideoTracks(), ...dest.stream.getAudioTracks()]);
    const recorder = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), videoBitsPerSecond: 8_000_000 });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const stopped = new Promise<void>((resolve) => (recorder.onstop = () => resolve()));

    const starts = clipStarts(edit.clips);
    const total = starts.length ? starts[starts.length - 1] + (edit.clips.at(-1)!.out - edit.clips.at(-1)!.in) : 0;
    const draw = (t: number) => {
      ctx.drawImage(video, 0, 0, w, h);
      drawTexts(ctx, textsAt(edit.texts, t), w, h);
    };

    for (let i = 0; i < edit.clips.length; i++) {
      if (signal?.aborted) throw new DOMException("Export cancelled", "AbortError");
      const clip = edit.clips[i];
      video.currentTime = clip.in;
      await once(video, "seeked");
      draw(starts[i]);
      if (recorder.state === "inactive") recorder.start(250);
      else recorder.resume();
      await video.play();
      await new Promise<void>((resolve, reject) => {
        const step = () => {
          if (signal?.aborted) return reject(new DOMException("Export cancelled", "AbortError"));
          const ct = Math.min(video.currentTime, clip.out);
          const t = starts[i] + (ct - clip.in);
          draw(t);
          onProgress?.(total ? t / total : 1);
          if (video.currentTime >= clip.out - 0.01 || video.ended) return resolve();
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
      video.pause();
      recorder.pause();
    }
    recorder.stop();
    await stopped;
    onProgress?.(1);
    const type = recorder.mimeType || mimeType || "video/webm";
    return { blob: new Blob(chunks, { type }), extension: type.includes("mp4") ? "mp4" : "webm" };
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
    video.remove();
    void audio.close();
  }
}
