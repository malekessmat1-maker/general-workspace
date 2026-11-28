"use client";

import { humanError } from "@/lib/ui/human-error";

/** The engine is switched on for this customer but doesn't answer right now (motion-routes.ts answers 503). */
export const ENGINE_DOWN = "engine_unavailable";
const DOWN_TEXT = "Era's motion engine is unavailable right now. Your work is safe; please try again later.";

export class MotionError extends Error {
  readonly status: number;
  readonly code: string | null;
  constructor(status: number, code: string | null, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
  get unavailable(): boolean {
    return this.code === ENGINE_DOWN || this.status === 503 || this.status === 502 || this.status === 504;
  }
}

/**
 * A call to Era's own /api/epoch/motion/* routes (never to the engine itself). JSON in and out; any failure is a
 * MotionError with words a customer can read, and "the engine is down" is told apart so pages can say so.
 */
export async function motionApi<T>(path: string, init: { method?: string; json?: unknown; body?: BodyInit; contentType?: string } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/epoch/motion${path}`, {
      method: init.method ?? (init.json !== undefined || init.body !== undefined ? "POST" : "GET"),
      headers: init.json !== undefined ? { "Content-Type": "application/json" } : init.contentType ? { "Content-Type": init.contentType } : undefined,
      body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
      cache: "no-store",
    });
  } catch (e) {
    throw new MotionError(0, "network", humanError(e));
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: string; code?: string }) | null;
  if (!res.ok || !data) {
    const code = data?.code ?? null;
    if (code === ENGINE_DOWN || res.status >= 500) throw new MotionError(res.status, ENGINE_DOWN, DOWN_TEXT);
    if (res.status === 404 && !data?.error) throw new MotionError(404, "not_found", "This isn't available on your account.");
    throw new MotionError(res.status, code, humanError(new Error(data?.error ?? "That didn't work. Please try again.")));
  }
  return data;
}

/** Big photos are scaled down in the browser (longest side 2048 px, JPEG or PNG) so the upload stays under 4 MB. */
export async function shrinkImage(file: Blob, maxSide = 2048, keepPng = false): Promise<Blob> {
  if (file.size < 3_500_000 && !(file.type && !/^image\/(png|jpeg|webp)$/.test(file.type))) return file;
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * k);
  canvas.height = Math.round(bmp.height * k);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const type = keepPng ? "image/png" : "image/jpeg";
  const out = await new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.9));
  if (!out) throw new MotionError(400, "unreadable_image", "That picture couldn't be read. Try a PNG or JPEG.");
  return out;
}

/** Uploads a still to Era's engine through Era's server; answers the engine's asset id for it. */
export async function uploadStill(file: Blob, keepPng = false): Promise<string> {
  const small = await shrinkImage(file, 2048, keepPng);
  const type = /^image\/(png|jpeg|webp)$/.test(small.type) ? small.type : "image/png";
  const r = await motionApi<{ assetId: string }>("/images", { method: "POST", body: small, contentType: type });
  return r.assetId;
}
