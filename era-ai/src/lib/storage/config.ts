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
