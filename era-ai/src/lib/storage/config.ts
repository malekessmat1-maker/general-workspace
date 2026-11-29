export const ACCEPTED_VIDEO_TYPES = {
  "video/mp4": [".mp4", ".m4v"],
  "video/quicktime": [".mov"],
  "video/webm": [".webm"],
  "video/x-matroska": [".mkv"],
} as const;

export type AcceptedVideoType = keyof typeof ACCEPTED_VIDEO_TYPES;

export const ACCEPT_ATTRIBUTE = [
  ...Object.keys(ACCEPTED_VIDEO_TYPES),
  ...Object.values(ACCEPTED_VIDEO_TYPES).flat(),
].join(",");

/** 5 GiB: the largest object a single S3 PUT accepts. */
export const MAX_UPLOAD_BYTES = Number(process.env.NEXT_PUBLIC_MAX_UPLOAD_BYTES ?? 5 * 1024 ** 3);
export const MAX_FILES_PER_PROJECT = 10;
/** 30 GiB: the largest video a resumable multipart upload takes (an 8-hour 1080p stream recording). */
export const LARGE_UPLOAD_BYTES = Number(process.env.NEXT_PUBLIC_LARGE_UPLOAD_BYTES ?? 30 * 1024 ** 3);
/** Files above this go up in resumable parts (when the store can do it), not one PUT. */
export const MULTIPART_ABOVE_BYTES = 200 * 1024 ** 2;

/**
 * Part size and count for a multipart upload: 16 MiB parts, larger (in whole MiB) when the file would need more than
 * 9,000 parts (S3's limit is 10,000).
 */
export function multipartPlan(size: number): { partSize: number; partCount: number } {
  const mib = 1024 ** 2;
  const partSize = Math.max(16 * mib, Math.ceil(size / 9_000 / mib) * mib);
  return { partSize, partCount: Math.max(1, Math.ceil(size / partSize)) };
}

/** Resolve the MIME type, trusting the extension when browsers report none (e.g. .mkv). */
export function resolveVideoType(fileName: string, reported: string): AcceptedVideoType | null {
  if (reported in ACCEPTED_VIDEO_TYPES) return reported as AcceptedVideoType;
  const ext = fileName.slice(fileName.lastIndexOf(".")).toLowerCase();
  for (const [type, exts] of Object.entries(ACCEPTED_VIDEO_TYPES)) {
    if ((exts as readonly string[]).includes(ext)) return type as AcceptedVideoType;
  }
  return null;
}

export function safeFileName(name: string): string {
  const cleaned = name.normalize("NFKD").replace(/[^\w.\-]+/g, "-").replace(/-+/g, "-").replace(/^[-.]+/, "");
  return (cleaned || "footage").slice(-120);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i++;
  }
  return `${value.toFixed(value < 10 ? 1 : 0)} ${units[i]}`;
}

/** Reference images for generated videos (documented provider limit: 25 MB, PNG/JPEG/WebP). */
export const REFERENCE_IMAGE_TYPES = {
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/webp": [".webp"],
} as const;
export type ReferenceImageType = keyof typeof REFERENCE_IMAGE_TYPES;
export const REFERENCE_ACCEPT = [...Object.keys(REFERENCE_IMAGE_TYPES), ...Object.values(REFERENCE_IMAGE_TYPES).flat()].join(",");
export const MAX_REFERENCE_BYTES = 25 * 1024 * 1024;
export const MAX_REFERENCE_IMAGES = 8;

/** Image type from the extension (the part we control in the storage key). */
export function referenceTypeFor(fileName: string): ReferenceImageType | null {
  const ext = fileName.slice(fileName.lastIndexOf(".")).toLowerCase();
  for (const [type, exts] of Object.entries(REFERENCE_IMAGE_TYPES)) {
    if ((exts as readonly string[]).includes(ext)) return type as ReferenceImageType;
  }
  return null;
}

export function resolvePhotoType(fileName: string, contentType: string): ReferenceImageType | null {
  const clean = contentType.split(";")[0].trim().toLowerCase();
  if (clean in REFERENCE_IMAGE_TYPES) return clean as ReferenceImageType;
  return referenceTypeFor(fileName);
}

export const SFX_AUDIO_TYPES = {
  "audio/mpeg": [".mp3"],
  "audio/wav": [".wav"],
  "audio/ogg": [".ogg"],
  "audio/mp4": [".m4a"],
} as const;
export type SfxAudioType = keyof typeof SFX_AUDIO_TYPES;
export const SFX_ACCEPT = [...Object.keys(SFX_AUDIO_TYPES), ...Object.values(SFX_AUDIO_TYPES).flat()].join(",");

export function resolveSfxType(fileName: string, contentType: string): SfxAudioType | null {
  const clean = contentType.split(";")[0].trim().toLowerCase();
  if (clean in SFX_AUDIO_TYPES) return clean as SfxAudioType;
  const dot = fileName.lastIndexOf(".");
  if (dot < 0) return null;
  const ext = fileName.slice(dot).toLowerCase();
  for (const [type, exts] of Object.entries(SFX_AUDIO_TYPES)) {
    if ((exts as readonly string[]).includes(ext)) return type as SfxAudioType;
  }
  return null;
}

/** Storage keys for reference images: uploads/{userId}/refs/… */
export const referencePrefix = (userId: string) => `uploads/${userId}/refs/`;

/**
 * SECURITY (part-C finding C-2): a storage key with a "." or ".." path segment
 * (`uploads/<attacker>/../<victim>/2026-11-01/clip.mp4`) passes a bare
 * `key.startsWith('uploads/<attacker>/')` ownership check, and `encodeURIComponent("..")` is still
 * `..`, so the HTTP request built from it (object-store.ts) is normalized by the client/server and
 * actually resolves to the victim's object. `object-store.ts`'s `encodeKey`/`presign` now refuse this
 * too, as the last line of defence — but every route that checks ownership with its own `startsWith`
 * must reject it first. Use `ownKey`/`ownUploadKey` instead of a bare `startsWith` check.
 */
export function hasTraversalSegment(key: string): boolean {
  return key.split("/").some((s) => s === "." || s === "..");
}

/** `key` is under `${prefix}/${userId}/`, with no ".." escape. One shared check instead of ad hoc
 *  `key.startsWith(...)` tests scattered across jobs, projects, clips and multipart uploads. */
export function ownKey(key: string, prefix: string, userId: string): boolean {
  return !hasTraversalSegment(key) && key.startsWith(`${prefix}/${userId}/`);
}

export const ownUploadKey = (key: string, userId: string) => ownKey(key, "uploads", userId);
