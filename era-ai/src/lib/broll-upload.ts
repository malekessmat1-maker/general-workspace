"use client";

import { useEffect, useRef, type Dispatch, type SetStateAction } from "react";
import { uploadFootage } from "./upload-footage";
import type { ExtraFootageItem } from "./video-analysis";
import { MAX_BROLL } from "./claude/broll";
import type { BrollItem } from "./claude/broll";

/** A b-roll video still on its way up (not stored yet and not failed). */
export const brollPending = (list: readonly ExtraFootageItem[]) => list.some((f) => !f.uploadedKey && !f.error);

/** One that failed to upload: the customer removes it (or adds it again) before sending. */
export const brollFailed = (list: readonly ExtraFootageItem[]) => list.some((f) => !f.uploadedKey && f.error);

/** Whether a stored key is the customer's own upload (b-roll they filmed), not an AI clip Era made. */
const ownUpload = (key: string | undefined) => Boolean(key && key.startsWith("uploads/"));

/** The job's `broll`: the customer's own uploaded b-roll, in the order added. */
export function brollForJob(list: readonly ExtraFootageItem[]): BrollItem[] {
  return list
    .filter((f) => ownUpload(f.uploadedKey))
    .slice(0, MAX_BROLL)
    .map((f) => ({ key: f.uploadedKey!, name: f.name.slice(0, 255), ...(f.durationSec && f.durationSec > 0 ? { duration: Math.round(f.durationSec * 100) / 100 } : {}) }));
}

/** The rest (AI clips Era made for this edit): they still go as attachments, as before. */
export const notOwnBroll = (list: readonly ExtraFootageItem[]) => list.filter((f) => !ownUpload(f.uploadedKey) && f.uploadedKey);

/** A video file's length in seconds, read by the browser (undefined if it can't tell). */
function videoSeconds(file: File): Promise<number | undefined> {
  if (typeof document === "undefined" || typeof URL === "undefined" || !URL.createObjectURL) return Promise.resolve(undefined);
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    const done = (s?: number) => {
      URL.revokeObjectURL(url);
      resolve(s && Number.isFinite(s) && s > 0 ? s : undefined);
    };
    v.preload = "metadata";
    v.onloadedmetadata = () => done(v.duration);
    v.onerror = () => done(undefined);
    setTimeout(() => done(undefined), 8_000);
    v.src = url;
  });
}

/**
 * Uploads each b-roll video as soon as it's added (the + menu's "B-roll footage", or a video dropped mid-chat), the
 * same way main clips upload, and keeps its progress on the item so its chip can show it. AI clips Era made already
 * have their key and are left alone.
 */
export function useBrollUploads(list: readonly ExtraFootageItem[], setList: Dispatch<SetStateAction<ExtraFootageItem[]>>) {
  const started = useRef(new Set<string>());
  useEffect(() => {
    for (const item of list) {
      if (item.uploadedKey || item.error || started.current.has(item.id)) continue;
      started.current.add(item.id);
      const patch = (p: Partial<ExtraFootageItem>) => setList((xs) => xs.map((x) => (x.id === item.id ? { ...x, ...p } : x)));
      void videoSeconds(item.file).then((s) => s && patch({ durationSec: s }));
      uploadFootage(item.file, (progress) => patch({ progress }))
        .then((key) => patch({ uploadedKey: key, progress: 1 }))
        .catch((e: Error) => patch({ error: e.message || "Upload failed" }));
    }
  }, [list, setList]);
}
