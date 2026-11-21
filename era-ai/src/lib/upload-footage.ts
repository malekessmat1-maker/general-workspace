"use client";

import { upload as blobUpload } from "@vercel/blob/client";

/**
 * Uploads one video to Era's storage (Vercel Blob in production, a signed PUT elsewhere) and returns
 * its key. Same flow as the composer's uploads: /api/uploads names the key under the user's folder.
 */
export function uploadFootage(file: File, onProgress: (p: number) => void, signal?: AbortSignal): Promise<string> {
  const started = Date.now();
  return uploadToStorage(file, "footage", onProgress, signal).then((key) => {
    uploads.push({ started, finished: Date.now() });
    return key;
  });
}

/** Footage uploads finished since the last takeUploadSpanMs(): for the ops timings (/admin/status). */
const uploads: { started: number; finished: number }[] = [];

/**
 * How long this page spent uploading footage for the edit being sent (first start → last finish of the uploads done
 * since the last call), or undefined when nothing was uploaded. Resets the list.
 */
export function takeUploadSpanMs(): number | undefined {
  if (!uploads.length) return undefined;
  const span = Math.max(...uploads.map((u) => u.finished)) - Math.min(...uploads.map((u) => u.started));
  uploads.length = 0;
  return span >= 0 ? span : undefined;
}

/**
 * Uploads one still image (PNG, JPEG or WebP) the same way, as a "reference" (key under uploads/<uid>/refs/), e.g. the
 * start image of a premium AI video shot. Returns its key.
 */
export function uploadReferenceImage(file: File, onProgress: (p: number) => void = () => undefined, signal?: AbortSignal): Promise<string> {
  return uploadToStorage(file, "reference", onProgress, signal);
}

async function uploadToStorage(file: File, purpose: "footage" | "reference", onProgress: (p: number) => void, signal?: AbortSignal): Promise<string> {
  const res = await fetch("/api/uploads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fileName: file.name, contentType: file.type, size: file.size, purpose }),
  });
  const data = (await res.json().catch(() => ({}))) as { driver?: string; key?: string; contentType?: string; target?: { url: string; headers: Record<string, string> }; error?: string };
  if (!res.ok || !data.key) throw new Error(data.error ?? "Couldn't start the upload.");
  if (data.driver === "blob") {
    const result = await blobUpload(data.key, file, {
      access: "private",
      handleUploadUrl: "/api/uploads/blob",
      contentType: data.contentType,
      multipart: file.size > 100 * 1024 * 1024,
      abortSignal: signal,
      onUploadProgress: (e) => onProgress(e.percentage / 100),
    });
    return result.pathname;
  }
  if (!data.target) throw new Error("Upload target missing.");
  const target = data.target;
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", target.url);
    for (const [k, v] of Object.entries(target.headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status})`)));
    xhr.onerror = () => reject(new Error("Network error — retry."));
    xhr.onabort = () => reject(new Error("Upload cancelled."));
    signal?.addEventListener("abort", () => xhr.abort());
    xhr.send(file);
  });
  return data.key;
}
