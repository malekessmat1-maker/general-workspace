// Upload rules shared by the browser uploader and the server (server re-validates everything).

export const UPLOAD_TYPES: Record<string, { mimes: string[]; kind: "footage" | "reference" }> = {
  mp4: { mimes: ["video/mp4"], kind: "footage" },
  mov: { mimes: ["video/quicktime"], kind: "footage" },
  m4v: { mimes: ["video/x-m4v", "video/mp4"], kind: "footage" },
  webm: { mimes: ["video/webm"], kind: "footage" },
  mkv: { mimes: ["video/x-matroska"], kind: "footage" },
  avi: { mimes: ["video/x-msvideo", "video/avi"], kind: "footage" },
  mxf: { mimes: ["application/mxf"], kind: "footage" },
  mp3: { mimes: ["audio/mpeg", "audio/mp3"], kind: "footage" },
  wav: { mimes: ["audio/wav", "audio/x-wav", "audio/wave"], kind: "footage" },
  m4a: { mimes: ["audio/mp4", "audio/x-m4a"], kind: "footage" },
  aac: { mimes: ["audio/aac"], kind: "footage" },
  flac: { mimes: ["audio/flac", "audio/x-flac"], kind: "footage" },
  jpg: { mimes: ["image/jpeg"], kind: "reference" },
  jpeg: { mimes: ["image/jpeg"], kind: "reference" },
  png: { mimes: ["image/png"], kind: "reference" },
  webp: { mimes: ["image/webp"], kind: "reference" },
  gif: { mimes: ["image/gif"], kind: "reference" },
  heic: { mimes: ["image/heic", "image/heif"], kind: "reference" },
  tif: { mimes: ["image/tiff"], kind: "reference" },
  tiff: { mimes: ["image/tiff"], kind: "reference" },
  pdf: { mimes: ["application/pdf"], kind: "reference" },
  zip: { mimes: ["application/zip", "application/x-zip-compressed", "application/x-zip"], kind: "footage" },
  rar: { mimes: ["application/vnd.rar", "application/x-rar-compressed", "application/x-rar"], kind: "footage" },
  "7z": { mimes: ["application/x-7z-compressed"], kind: "footage" },
};

export const ACCEPT_ATTR = Object.keys(UPLOAD_TYPES)
  .map((e) => "." + e)
  .join(",");

export const extOf = (name: string) => (name.includes(".") ? name.split(".").pop()!.toLowerCase() : "");

export const DEFAULT_MAX_GB = 20;

export function validateFile(name: string, mime: string, size: number, maxBytes: number): string | null {
  const ext = extOf(name);
  const rule = UPLOAD_TYPES[ext];
  if (!rule) return `“.${ext || "?"}” files aren't supported. Upload video, audio, images, PDF or a .zip — or send a Dropbox / Google Drive link.`;
  // Browsers sometimes report an empty or generic MIME; accept those but reject contradictory ones.
  if (mime && mime !== "application/octet-stream" && !rule.mimes.includes(mime)) return `File type ${mime} doesn't match .${ext}.`;
  if (size <= 0) return "File is empty.";
  if (size > maxBytes) return `File exceeds the ${(maxBytes / 1024 ** 3).toFixed(0)} GB limit.`;
  return null;
}

export const isImageName = (name: string) => ["jpg", "jpeg", "png", "webp", "gif", "heic"].includes(extOf(name));

export const isVideoName = (name: string) => ["mp4", "mov", "m4v", "webm"].includes(extOf(name));

export function formatBytes(n: number | null | undefined) {
  if (!n) return "—";
  const u = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  let v = Number(n);
  while (v >= 1024 && i < u.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(v < 10 && i > 0 ? 1 : 0)} ${u[i]}`;
}

export function formatTimecode(s: number) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

/** What part of the video a revision is about: the client's timeframe, else the timecode, else a general note. */
export function revisionWhen(r: { timeframe?: string | null; timecode_seconds: number | null }) {
  return r.timeframe?.trim() || (r.timecode_seconds !== null ? formatTimecode(r.timecode_seconds) : "note");
}
