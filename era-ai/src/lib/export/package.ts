/**
 * The editable project's zip: the timeline in three formats, captions, a README for each editor, the licences of
 * everything Era added, and the media folder (the customer's footage as uploaded, b-roll, voiceover, music, sound
 * effects, and the finished video). `open` fetches a media file; the route supplies it (lib/export/package.ts stays
 * pure so it is tested without storage).
 */
import type { RenderSpec } from "../../../sandbox/render/src/types.ts";
import { toEdl, toFcpxml, toSrt, toXmeml } from "./formats.ts";
import { specToOtio } from "../engines/timeline/otio.ts";

import { buildProject, type Project, type ProjectMedia, type TimelineOptions } from "./timeline.ts";
import { zipStream, type ZipEntry } from "./zip.ts";

/** The timeline as OpenTimelineIO, pointing at the same files as the other formats (media/…). */
function otioOf(spec: RenderSpec, project: Project): string {
  const footage = project.media.filter((m) => m.source.kind === "footage");
  const media = footage.map((m, i) => ({ id: `footage${i + 1}`, name: m.path.split("/").pop() ?? `footage-${i + 1}`, url: m.path }));
  return JSON.stringify(specToOtio(spec, { media: [...media, ...(project.media.some((m) => m.path.startsWith("media/voiceover")) ? [{ id: "voiceover", name: "voiceover", url: project.media.find((m) => m.path.startsWith("media/voiceover"))!.path }] : [])] }), null, 2);
}

export type MediaOpener = (m: ProjectMedia) => Promise<ReadableStream<Uint8Array> | null>;

/** A file-name-safe version of the edit's title. */
export function projectSlug(title: string): string {
  return title.normalize("NFKD").replace(/[^\w-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "era-edit";
}

export function readme(p: Project, slug: string, missing: string[] = []): string {
  const secs = (p.durationF / p.fps).toFixed(1);
  const lines = [
    `${p.name}`,
    `Editable project from Era AI · ${p.width}×${p.height} · ${p.fps} fps · ${secs} s`,
    "",
    "WHAT'S INSIDE",
    ...[
      [`${slug}.fcpxml`, "Final Cut Pro and DaVinci Resolve"],
      [`${slug}.xml`, "Premiere Pro and DaVinci Resolve (Final Cut Pro XML)"],
      [`${slug}.edl`, "The footage cut only, for any editor (CMX3600)"],
      [`${slug}.otio`, "OpenTimelineIO: every track, the caption words, the sound buses and the style"],
      ["captions.srt", "The captions, timed"],
      ["media/", "Everything the timeline uses: your footage as uploaded, b-roll, graphics, voiceover, music, sound effects"],
      ["LICENSES.txt", "Where every added clip, photo and track comes from, and its licence"],
    ].map(([f, what], _i, all) => `  ${f.padEnd(Math.max(...all.map((r) => r[0].length)) + 3)}${what}`),
    "",
    "TRACKS",
    "  V1  Your footage: every cut, speed change and punch-in (Scale)",
    "  V2  B-roll, photos",
    ...(p.media.some((m) => m.source.kind === "overlay")
      ? ["  V3  Motion graphics: transparent ProRes 4444 clips (media/graphics)", "  V4  Text pops: transparent ProRes 4444 clips"]
      : ["  V3  Motion graphics (clips of the finished video)", "  V4  Text pops (editable titles)"]),
    "  V5  Captions (editable titles; also captions.srt)",
    "  V6  The finished Era video, switched off: turn it on to compare",
    "  A1  Your footage's sound   A2 Voiceover   A3 Music   A4 Sound effects",
    "  Markers: the hook, each new section, and anything Era drew that an editor can't import",
    "",
    "OPEN IT",
    "  Keep the timeline file next to the media folder (unzip the whole thing first).",
    "",
    "  Premiere Pro",
    `    File → Import… → choose ${slug}.xml. A new sequence opens with every track.`,
    "    If a clip shows as offline: right-click it → Link Media… → point at the media folder.",
    "    Captions: File → Import… → captions.srt, then drag it onto the sequence.",
    "",
    "  DaVinci Resolve",
    `    File → Import → Timeline… → choose ${slug}.fcpxml (or ${slug}.xml).`,
    "    Leave \"Automatically import source clips into media pool\" ticked.",
    "    Captions: File → Import → Subtitle… → captions.srt.",
    "",
    "  Final Cut Pro",
    `    File → Import → XML… → choose ${slug}.fcpxml. The project opens in a new event called "Era".`,
    "    Captions: File → Import → Captions… → captions.srt.",
    "",
    "  Anything else",
    `    Import ${slug}.edl and relink to media/footage.`,
    "",
    "GOOD TO KNOW",
    "  • The footage is set to fill the frame. If your editor fits it instead, set the clips to Fill (or Scale to Frame Size).",
    ...p.notes.map((n) => `  • ${n}`),
    ...(missing.length ? ["  • These files couldn't be fetched and are missing from media/ (the timeline still lists them):", ...missing.map((m) => `      ${m}`)] : []),
    "",
    "Made with Era AI.",
    "",
  ];
  return lines.join("\n");
}

export function licenses(p: Project): string {
  const rows = p.media
    .filter((m) => m.credit || m.source.kind === "footage" || m.source.kind === "broll" || m.source.kind === "render" || m.source.kind === "overlay")
    .map((m) => {
      const who = m.source.kind === "footage" || m.source.kind === "broll" ? "Your own footage." : m.source.kind === "render" || m.source.kind === "overlay" ? "Rendered by Era AI for this edit." : m.credit ?? "";
      return `${m.path}\n  ${who}${m.source.kind === "url" ? `\n  Source: ${m.source.url.split("?")[0]}` : ""}`;
    });
  return [
    "Licences of the media in this project",
    "",
    "Stock clips and photos are used under their providers' licences (Pexels, Pixabay, Wikimedia Commons, public domain archives).",
    "They may be used inside your video; they may not be resold or redistributed as standalone files.",
    "Music and sound effects are CC0, CC BY (credit the author where noted) or Era's own.",
    "",
    ...rows,
    "",
  ].join("\n");
}

/** The zip's entries, in order: the small files first, then media (the timeline opens even if a download stops). */
export function projectEntries(spec: RenderSpec, opts: TimelineOptions, open: MediaOpener, missing: string[]): { project: Project; slug: string; entries: ZipEntry[] } {
  const project = buildProject(spec, opts);
  const slug = projectSlug(project.name);
  const dir = `${slug}/`;
  const entries: ZipEntry[] = [
    { name: `${dir}${slug}.fcpxml`, data: toFcpxml(project) },
    { name: `${dir}${slug}.xml`, data: toXmeml(project) },
    { name: `${dir}${slug}.edl`, data: toEdl(project) },
    { name: `${dir}${slug}.otio`, data: otioOf(spec, project) },
    { name: `${dir}captions.srt`, data: toSrt(project) },
    { name: `${dir}LICENSES.txt`, data: licenses(project) },
    ...project.media.map((m): ZipEntry => ({ name: `${dir}${m.path}`, data: () => open(m) })),
  ];
  // The README last, so it can list any file that couldn't be fetched.
  entries.push({ name: `${dir}README.txt`, data: async () => new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(readme(project, slug, missing))); c.close(); } }) });
  return { project, slug, entries };
}

export function projectZip(spec: RenderSpec, opts: TimelineOptions, open: MediaOpener): { slug: string; stream: ReadableStream<Uint8Array> } {
  const missing: string[] = [];
  const { slug, entries } = projectEntries(spec, opts, open, missing);
  const prefix = `${slug}/`;
  return { slug, stream: zipStream(entries, { onMissing: (n) => missing.push(n.slice(prefix.length)) }) };
}
