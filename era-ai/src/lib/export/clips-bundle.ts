import { toEdl, toFcpxml, toSrt, toXmeml } from "./formats.ts";
import { projectSlug } from "./package.ts";
import type { Project } from "./timeline.ts";
import { zipStream, type ZipEntry } from "./zip.ts";

/** One finished clip, as the bundle needs it. */
export type BundleClip = { rank: number; title: string; seconds: number; source: { start: number; end: number } | null };

export type BundleInput = {
  /** The long recording's name (the editor relinks to it). */
  sourceName: string;
  aspect: "9:16" | "1:1" | "4:5" | "16:9";
  clips: BundleClip[];
  /** Include an editable project (FCPXML / Premiere XML / EDL) per clip. */
  projects: boolean;
  /** Opens a clip's rendered MP4, or null if it can't be fetched right now. */
  open: (rank: number) => Promise<ReadableStream<Uint8Array> | null>;
};

const FPS = 30;
const SIZES: Record<BundleInput["aspect"], [number, number]> = { "9:16": [1080, 1920], "1:1": [1080, 1080], "4:5": [1080, 1350], "16:9": [1920, 1080] };
const pad = (n: number) => String(n).padStart(2, "0");

/** The file name of clip `c` inside the bundle (`01-title.mp4`). */
export function clipFileName(c: BundleClip): string {
  return `${pad(c.rank)}-${projectSlug(c.title || `clip-${c.rank}`)}`;
}

/**
 * The editable project of one clip: the original recording on V1 at the clip's place in it (the editor relinks to
 * their own file; Era doesn't put a multi-hour recording in the zip), and Era's finished clip on V2, switched off,
 * as the reference. The rendered clip is the one file the project ships with.
 */
export function clipProject(c: BundleClip, sourceName: string, aspect: BundleInput["aspect"]): Project {
  const [width, height] = SIZES[aspect] ?? SIZES["9:16"];
  const durationF = Math.max(1, Math.round(c.seconds * FPS));
  const ext = (/\.([a-z0-9]{2,5})$/i.exec(sourceName)?.[1] ?? "mp4").toLowerCase();
  const inF = c.source ? Math.max(0, Math.round(c.source.start * FPS)) : 0;
  const srcLenF = c.source ? Math.max(durationF, Math.round(c.source.end * FPS)) : durationF;
  const original = `media/original-recording.${ext}`;
  const notes = [
    `V1 points at your original recording (${sourceName}). It isn't in this zip: when your editor asks, relink it to your copy of that file.`,
    c.source ? `This clip starts ${c.source.start.toFixed(2)} s into the recording.` : "Era didn't record where this clip sits in the recording, so V1 starts at its beginning.",
    "Era's cut, captions and graphics are in the finished clip on V2 (switched off): turn it on to compare, or use it as is.",
  ];
  return {
    name: c.title || `Clip ${c.rank}`,
    width,
    height,
    fps: FPS,
    durationF,
    media: [
      { id: "orig", path: original, kind: "video", hasAudio: true, durationF: srcLenF, source: { kind: "key", key: original } },
      { id: "era", path: "media/era-clip.mp4", kind: "video", hasAudio: true, durationF, source: { kind: "render" } },
    ],
    clips: [
      { media: "orig", track: "V1", name: sourceName, startF: 0, durationF, inF, speed: 1, volume: 1, scale: 1, enabled: true },
      { media: "orig", track: "A1", name: sourceName, startF: 0, durationF, inF, speed: 1, volume: 1, scale: 1, enabled: true },
      { media: "era", track: "V2", name: "Era clip (reference)", startF: 0, durationF, inF: 0, speed: 1, volume: 1, scale: 1, enabled: false },
    ],
    titles: [],
    markers: [{ atF: 0, name: "Clip start", note: c.title }],
    notes,
  };
}

const text = (s: string) => async () => new ReadableStream<Uint8Array>({ start(ctl) { ctl.enqueue(new TextEncoder().encode(s)); ctl.close(); } });

/**
 * Every finished clip in one zip, streamed one file at a time (10–20 clips never sit in memory together). With
 * `projects`, each clip also gets a folder with its editable timeline and the rendered clip as its media.
 */
export function clipsBundleEntries(i: BundleInput, missing: string[] = []): ZipEntry[] {
  const entries: ZipEntry[] = [];
  for (const c of [...i.clips].sort((a, b) => a.rank - b.rank)) {
    const base = clipFileName(c);
    entries.push({ name: `${base}.mp4`, data: () => i.open(c.rank) });
    if (!i.projects) continue;
    const p = clipProject(c, i.sourceName, i.aspect);
    const dir = `projects/${base}/`;
    entries.push(
      { name: `${dir}${base}.fcpxml`, data: toFcpxml(p) },
      { name: `${dir}${base}.xml`, data: toXmeml(p) },
      { name: `${dir}${base}.edl`, data: toEdl(p) },
      { name: `${dir}captions.srt`, data: toSrt(p) },
      { name: `${dir}media/era-clip.mp4`, data: () => i.open(c.rank) },
    );
  }
  entries.push({
    name: "README.txt",
    data: async () =>
      (await text(
        [
          `Clips from ${i.sourceName}, made with Era.`,
          "",
          "Each NN-title.mp4 is a finished clip, best first.",
          ...(i.projects
            ? [
                "",
                "projects/ has one folder per clip with an editable timeline:",
                "  Final Cut Pro: File > Import > XML…, pick the .fcpxml",
                "  Premiere Pro: File > Import…, pick the .xml",
                "  DaVinci Resolve: File > Import > Timeline…, pick the .fcpxml or .xml",
                "V1 is your original recording at the clip's place in it: relink it to your copy of the file when asked.",
                "V2 is Era's finished clip, switched off, to compare against or use as is.",
              ]
            : []),
          ...(missing.length ? ["", "Couldn't be fetched just now (download them from Era one by one):", ...missing.map((m) => `  ${m}`)] : []),
        ].join("\n"),
      ))(),
  });
  // `missing` fills while the zip streams; the README is the last entry, so it sees the full list.
  return entries;
}

export function clipsBundleZip(i: BundleInput): ReadableStream<Uint8Array> {
  const missing: string[] = [];
  return zipStream(clipsBundleEntries(i, missing), { onMissing: (n) => missing.push(n) });
}
