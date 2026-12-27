import type { EffortTier, JobKind } from "./claude/models";
import type { PromptAttachment } from "./claude/prompt";

export type PhotoItem = {
  id: string;
  file: File;
  name: string;
  dataUrl: string;
  role: "use" | "reference";
};

export type ExtraFootageItem = {
  id: string;
  file: File;
  name: string;
  durationSec?: number;
  /** Where it's stored once uploaded: the customer's own b-roll (uploads/…) or an AI clip Era made (results/…). */
  uploadedKey?: string;
  /** The customer's own b-roll while it uploads (0–1). */
  progress?: number;
  error?: string;
};

export type ReferenceVideoAnalysis = {
  fileName: string;
  durationSec: number;
  cuts: { start: number; end: number }[];
  avgShotSec: number;
  pace: "steady" | "fast" | "aggressive";
  frames: string[];
  summary: string;
  /** The file itself, in this browser (uploaded as the job's style reference; never sent in the JSON). */
  file?: File;
  /** Where it's stored once uploaded (uploads/<uid>/refs/videos/…). */
  uploadedKey?: string;
  /** Upload progress (0–1) while it uploads. */
  progress?: number;
  error?: string;
};

/** The job body's `reference` (lib/claude/reference.ts): the stored file and the browser's quick analysis. */
export function referenceForJob(ref: ReferenceVideoAnalysis | null | undefined) {
  if (!ref?.uploadedKey) return null;
  return {
    key: ref.uploadedKey,
    name: ref.fileName.slice(0, 255) || "reference.mp4",
    ...(ref.durationSec > 0 ? { duration: ref.durationSec } : {}),
    analysis: { cuts: ref.cuts.slice(0, 60), avgShotSec: ref.avgShotSec, pace: ref.pace, summary: ref.summary.slice(0, 2_000) },
  };
}

/** The reference is still uploading (the send waits for it) or failed. */
export const referencePending = (ref: ReferenceVideoAnalysis | null | undefined) => Boolean(ref?.file && !ref.uploadedKey && !ref.error);

export type PendingChatHandoff = {
  prompt?: string;
  kind?: JobKind;
  aspect?: "9:16" | "16:9" | "1:1" | "4:5";
  effort?: EffortTier;
  brollAllowed?: boolean;
  sampleId?: string | null;
  transitions?: string[];
  sfxPack?: string;
  customSfxName?: string | null;
  mainVideoFile?: File | null;
  uploadedMedia?: { key: string; name: string } | null;
  photos?: PhotoItem[];
  extraFootage?: ExtraFootageItem[];
  referenceAnalysis?: ReferenceVideoAnalysis | null;
  clippingMode?: {
    enabled: boolean;
    clipCount: number;
    clipDurationSec: number;
  } | null;
};

let pendingHandoff: PendingChatHandoff | null = null;

export function setPendingChatHandoff(handoff: PendingChatHandoff) {
  pendingHandoff = handoff;
}

export function consumePendingChatHandoff(): PendingChatHandoff | null {
  const current = pendingHandoff;
  pendingHandoff = null;
  return current;
}

/** Resize and encode an image File to a compact base64 JPEG data URL (<180 KB) for Claude vision & preview. */
export async function fileToCompactDataUrl(file: File, maxDim = 768, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round((img.width || 640) * scale));
        const h = Math.max(1, Math.round((img.height || 640) * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(url);
          reject(new Error("Canvas not available"));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        URL.revokeObjectURL(url);
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read image file."));
    };
    img.src = url;
  });
}

/**
 * Analyzes a reference video in the browser using PySceneDetect-style HSV/luma content difference
 * and extracts representative keyframe JPEGs + cut cadence so Era AI can replicate the reference edit.
 */
export async function analyzeReferenceVideo(file: File, maxFrames = 5): Promise<ReferenceVideoAnalysis> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "auto";
    video.muted = true;
    video.playsInline = true;

    const cleanup = () => {
      URL.revokeObjectURL(url);
    };

    video.onerror = () => {
      cleanup();
      reject(new Error("Could not decode reference video."));
    };

    video.onloadedmetadata = async () => {
      try {
        const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 15;
        const sampleCount = Math.min(36, Math.max(8, Math.floor(duration * 2)));
        const step = duration / sampleCount;

        const thumbW = 96;
        const thumbH = 96;
        const thumbCanvas = document.createElement("canvas");
        thumbCanvas.width = thumbW;
        thumbCanvas.height = thumbH;
        const thumbCtx = thumbCanvas.getContext("2d", { willReadFrequently: true });

        const frameCanvas = document.createElement("canvas");
        const scale = Math.min(1, 512 / Math.max(video.videoWidth || 512, video.videoHeight || 512));
        frameCanvas.width = Math.max(64, Math.round((video.videoWidth || 512) * scale));
        frameCanvas.height = Math.max(64, Math.round((video.videoHeight || 512) * scale));
        const frameCtx = frameCanvas.getContext("2d");

        const cutPoints: number[] = [0];
        let prevPixels: Uint8ClampedArray | null = null;
        const candidateFrames: { time: number; dataUrl: string }[] = [];

        const seekTo = (t: number) =>
          new Promise<void>((res) => {
            const onSeeked = () => {
              video.removeEventListener("seeked", onSeeked);
              res();
            };
            video.addEventListener("seeked", onSeeked);
            video.currentTime = Math.min(Math.max(0, t), Math.max(0, duration - 0.05));
          });

        for (let i = 0; i < sampleCount; i++) {
          const t = Number((i * step).toFixed(2));
          await seekTo(t);
          if (thumbCtx) {
            thumbCtx.drawImage(video, 0, 0, thumbW, thumbH);
            const curr = thumbCtx.getImageData(0, 0, thumbW, thumbH).data;
            if (prevPixels) {
              let diffSum = 0;
              for (let p = 0; p < curr.length; p += 16) {
                diffSum +=
                  Math.abs(curr[p] - prevPixels[p]) +
                  Math.abs(curr[p + 1] - prevPixels[p + 1]) +
                  Math.abs(curr[p + 2] - prevPixels[p + 2]);
              }
              const meanDiff = diffSum / ((curr.length / 16) * 3);
              const lastCut = cutPoints[cutPoints.length - 1] ?? 0;
              if (meanDiff > 27 && t - lastCut >= 0.75) {
                cutPoints.push(t);
                if (frameCtx && candidateFrames.length < maxFrames) {
                  frameCtx.drawImage(video, 0, 0, frameCanvas.width, frameCanvas.height);
                  candidateFrames.push({ time: t, dataUrl: frameCanvas.toDataURL("image/jpeg", 0.72) });
                }
              }
            } else if (frameCtx) {
              frameCtx.drawImage(video, 0, 0, frameCanvas.width, frameCanvas.height);
              candidateFrames.push({ time: t, dataUrl: frameCanvas.toDataURL("image/jpeg", 0.72) });
            }
            prevPixels = new Uint8ClampedArray(curr);
          }
        }

        const cuts: { start: number; end: number }[] = [];
        for (let i = 0; i < cutPoints.length; i++) {
          const start = Number(cutPoints[i].toFixed(2));
          const end = Number((cutPoints[i + 1] ?? duration).toFixed(2));
          if (end > start + 0.2) cuts.push({ start, end });
        }
        if (!cuts.length) cuts.push({ start: 0, end: Number(duration.toFixed(2)) });

        const avgShotSec = Number((duration / cuts.length).toFixed(2));
        const pace: "steady" | "fast" | "aggressive" =
          avgShotSec <= 1.9 ? "aggressive" : avgShotSec <= 3.8 ? "fast" : "steady";

        const summary = `Reference video "${file.name}" (${duration.toFixed(1)}s): ${cuts.length} detected scenes, avg shot ${avgShotSec}s (${pace} pace). Cut timings: ${cuts
          .slice(0, 18)
          .map((c) => `${c.start}–${c.end}s`)
          .join(", ")}. Mirror this exact cut cadence, pacing, and visual energy.`;

        cleanup();
        resolve({
          file,
          fileName: file.name,
          durationSec: Number(duration.toFixed(2)),
          cuts,
          avgShotSec,
          pace,
          frames: candidateFrames.slice(0, maxFrames).map((f) => f.dataUrl),
          summary,
        });
      } catch (err) {
        cleanup();
        reject(err);
      }
    };

    video.src = url;
  });
}

export function buildAttachmentsList(opts: {
  photos?: PhotoItem[];
  extraFootage?: ExtraFootageItem[];
  referenceAnalysis?: ReferenceVideoAnalysis | null;
  customSfxName?: string | null;
}): PromptAttachment[] {
  const list: PromptAttachment[] = [];
  for (const p of opts.photos ?? []) {
    list.push({
      kind: "photo",
      name: p.name,
      role: p.role,
    });
  }
  for (const v of opts.extraFootage ?? []) {
    list.push({
      kind: "video",
      name: v.name,
      key: v.uploadedKey,
      role: "use",
    });
  }
  if (opts.referenceAnalysis) {
    list.push({
      kind: "reference",
      name: opts.referenceAnalysis.fileName,
      role: "reference",
    });
  }
  if (opts.customSfxName) {
    list.push({
      kind: "sfx",
      name: opts.customSfxName,
      role: "use",
    });
  }
  return list;
}
