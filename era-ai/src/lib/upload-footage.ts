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

/**
 * Uploads a style reference video (a finished edit whose style the next edit copies) under uploads/<uid>/refs/videos/.
 * It's sent with the job as `reference`; Era's engine learns its style from the file. Returns its key.
 */
export function uploadReferenceVideo(file: File, onProgress: (p: number) => void = () => undefined, signal?: AbortSignal): Promise<string> {
  return uploadToStorage(file, "reference_video", onProgress, signal);
}

async function uploadToStorage(file: File, purpose: "footage" | "reference" | "reference_video", onProgress: (p: number) => void, signal?: AbortSignal): Promise<string> {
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

type MultipartStart = { key: string; uploadId: string; partSize: number; partCount: number };

async function multipartCall<T>(payload: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  const r = await fetch("/api/uploads/multipart", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), signal });
  const d = (await r.json().catch(() => ({}))) as T & { error?: string; code?: string };
  if (!r.ok) throw Object.assign(new Error(d.error ?? `Upload failed (${r.status})`), { status: r.status, code: d.code });
  return d;
}

const resumeKey = (f: File) => `era-mpu:${f.name}:${f.size}:${f.lastModified}`;

/**
 * Uploads a very large video (a long podcast or stream recording) in resumable parts straight to storage: four parts
 * at a time, each retried on a dropped connection, and a page reload or a new try with the same file picks up from the
 * parts already stored. Falls back to the one-PUT upload where the store can't do multipart. Returns the key.
 */
export async function uploadLargeFootage(file: File, onProgress: (p: number) => void, signal?: AbortSignal): Promise<string> {
  let plan: MultipartStart | null = null;
  let done = new Set<number>();
  const saved = (() => {
    try {
      return JSON.parse(localStorage.getItem(resumeKey(file)) ?? "null") as MultipartStart | null;
    } catch {
      return null;
    }
  })();
  if (saved?.key && saved.uploadId) {
    try {
      const st = await multipartCall<{ done: number[] }>({ action: "status", key: saved.key, uploadId: saved.uploadId }, signal);
      plan = saved;
      done = new Set(st.done);
    } catch {
      localStorage.removeItem(resumeKey(file)); // expired or finished: start over
    }
  }
  if (!plan) {
    try {
      plan = await multipartCall<MultipartStart>({ action: "start", fileName: file.name, contentType: file.type, size: file.size }, signal);
    } catch (err) {
      if ((err as { status?: number }).status === 501) return uploadFootage(file, onProgress, signal);
      throw err;
    }
    localStorage.setItem(resumeKey(file), JSON.stringify(plan));
  }
  const { key, uploadId, partSize, partCount } = plan;
  const sizeOf = (n: number) => Math.min(partSize, file.size - (n - 1) * partSize);
  const sent = new Map<number, number>();
  const report = () => {
    let bytes = 0;
    for (const n of done) bytes += sizeOf(n);
    for (const v of sent.values()) bytes += v;
    onProgress(Math.min(0.999, bytes / file.size));
  };
  report();
  const queue = Array.from({ length: partCount }, (_, i) => i + 1).filter((n) => !done.has(n));
  const urls = new Map<number, string>();
  const urlFor = async (n: number) => {
    if (!urls.has(n)) {
      const batch = queue.filter((m) => m >= n && !urls.has(m)).slice(0, 40);
      const r = await multipartCall<{ urls: Record<string, string> }>({ action: "urls", key, uploadId, numbers: batch.length ? batch : [n] }, signal);
      for (const [k, v] of Object.entries(r.urls)) urls.set(Number(k), v);
    }
    return urls.get(n)!;
  };
  const putPart = (n: number, url: string) =>
    new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", url);
      xhr.upload.onprogress = (e) => {
        sent.set(n, e.loaded);
        report();
      };
      xhr.onload = () => (xhr.status < 300 ? resolve() : reject(Object.assign(new Error(`Part ${n} failed (${xhr.status})`), { status: xhr.status })));
      xhr.onerror = () => reject(new Error("Network error"));
      xhr.onabort = () => reject(new DOMException("Upload cancelled.", "AbortError"));
      signal?.addEventListener("abort", () => xhr.abort(), { once: true });
      xhr.send(file.slice((n - 1) * partSize, (n - 1) * partSize + sizeOf(n)));
    });
  let next = 0;
  const worker = async () => {
    while (next < queue.length) {
      const n = queue[next++];
      for (let attempt = 1; ; attempt++) {
        try {
          await putPart(n, await urlFor(n));
          break;
        } catch (err) {
          sent.delete(n);
          if (signal?.aborted || attempt >= 6) throw err;
          if ((err as { status?: number }).status === 403) urls.delete(n); // the link expired: sign a new one
          await new Promise((r) => setTimeout(r, Math.min(30_000, 1000 * 2 ** attempt)));
        }
      }
      sent.delete(n);
      done.add(n);
      report();
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, queue.length || 1) }, worker));
  await multipartCall({ action: "finish", key, uploadId, partCount }, signal);
  localStorage.removeItem(resumeKey(file));
  onProgress(1);
  return key;
}
