/**
 * Era's timeline (RenderSpec, the one source of truth that both the preview player and the render draw) as an
 * OpenTimelineIO document, through Rushes 7.3's exporter (rushes/edit/otio.js): V1 footage pieces with their punch-ins
 * as keyframe tracks, V2 cutaways, V3 the caption token stream, V4 graphics, the voiceover on A1, the music bed on A2
 * and every effect on the bus it is mixed on (A4 risers, A5 whooshes, A6 impacts), plus the style preset and the QA
 * rules under metadata.ai_engine. Pure, so it runs in the browser (download) and on the server alike.
 */
import type { RenderSpec } from "../../../../sandbox/render/src/types.ts";
import * as otio from "../rushes/edit/otio.js";
import { busOfSfx } from "../rushes/audio/buses.js";

type Doc = Record<string, unknown>;
const toOtio = otio.toOtio as unknown as (tl: unknown, o: { flat: unknown; media?: unknown[]; peaks?: Record<string, number>; projectId?: string; title?: string }) => Doc;
const validate = otio.validateOtio as unknown as (doc: Doc) => string[];

export const OTIO_MIME = "application/vnd.opentimelineio+json";

/** The flat tracks Rushes' exporter reads, from a RenderSpec. Frames at the spec's rate; seconds elsewhere. */
export function flatOf(spec: RenderSpec) {
  const fps = spec.fps;
  const f = (sec: number) => Math.max(0, Math.round(sec * fps));
  const zoomsIn = (from: number, to: number) =>
    spec.zooms
      .filter((z) => f(z.start) < to && f(z.end) > from)
      .map((z) => ({ at: Math.max(0, z.start - from / fps), len: Math.max(1 / fps, z.end - z.start), scale: z.scale }));
  const cutAt = new Map((spec.transitions ?? []).map((t) => [f(t.at), t.kind]));
  const V1 = spec.segments.map((s, i) => ({
    id: `seg${i + 1}`,
    from: s.startFrame,
    dur: Math.max(1, s.frames),
    in: s.srcIn,
    media: `footage${(s.src ?? 0) + 1}`,
    layout: "full",
    motion: "none",
    zooms: zoomsIn(s.startFrame, s.startFrame + s.frames),
    ...(cutAt.has(s.startFrame) && i > 0 ? { tIn: { type: String(cutAt.get(s.startFrame)), dur: 0.4 } } : {}),
  }));
  const V2 = spec.scenes
    .filter((sc) => sc.type === "broll")
    .map((sc, i) => ({ id: `broll${i + 1}`, from: f(sc.start), dur: Math.max(1, f(sc.end) - f(sc.start)), in: 0, media: sc.media?.url ? `broll${i + 1}` : undefined, layout: "full", motion: "none" }));
  const captions = spec.captions.map((c, i) => ({
    id: `cap${i + 1}`,
    kind: "caption",
    from: f(c.start),
    dur: Math.max(1, f(c.end) - f(c.start)),
    props: { text: c.text, words: c.words.map((w) => ({ w: w.text, t: Math.max(0, w.start - c.start), d: Math.max(0.05, w.end - w.start) })) },
  }));
  const graphics = spec.scenes
    .filter((sc) => sc.type !== "broll")
    .map((sc, i) => ({ id: `gfx${i + 1}`, kind: sc.primitive ?? sc.type, from: f(sc.start), dur: Math.max(1, f(sc.end) - f(sc.start)), props: { keywords: sc.keywords, palette: sc.palette } }));
  const footageAudio = spec.hasFootage ? V1.map((c) => ({ ...c, gain: 0 })) : [];
  const narration = spec.voiceover ? [{ id: "vo:main", narration: true, from: 0, dur: spec.durationInFrames, in: 0, media: "voiceover" }] : [];
  return {
    fps,
    width: spec.width,
    height: spec.height,
    duration: spec.duration,
    V1,
    V2,
    V3: [...captions, ...graphics],
    A1: [...footageAudio, ...narration],
    A2: [],
    A3: spec.music ? [{ from: 0, dur: spec.durationInFrames, in: 0, src: spec.music.url ? "media:music" : `bed:${spec.music.query}` }] : [],
    A4: (spec.sfx ?? []).map((c, i) => ({ id: `sfx${i + 1}`, from: f(c.at), s: c.id ?? c.sound, bus: busOfSfx(c.id ?? c.sound), gain: c.gain ?? 0 })),
  };
}

/** The .otio document for a spec. `media` names the files behind the ids flatOf uses (footage1…, broll1…, voiceover, music). */
export function specToOtio(spec: RenderSpec, opts: { projectId?: string; media?: { id: string; name: string; url?: string }[] } = {}): Doc {
  const flat = flatOf(spec);
  const media = opts.media ?? [
    ...Array.from({ length: Math.max(1, spec.sources ?? 1) }, (_, i) => ({ id: `footage${i + 1}`, name: `footage-${i + 1}` })),
    ...spec.scenes.filter((sc) => sc.type === "broll" && sc.media?.url).map((sc, i) => ({ id: `broll${i + 1}`, name: `broll-${i + 1}`, url: sc.media!.url })),
    ...(spec.voiceover ? [{ id: "voiceover", name: "voiceover" }] : []),
    ...(spec.music?.url ? [{ id: "music", name: spec.music.query, url: spec.music.url }] : []),
  ];
  const tl = {
    title: spec.title,
    archetype: spec.archetype ?? null,
    look: { captionY: 1 - spec.safe.bottom - 0.1 },
    voice: spec.voiceover ? { voice: spec.voiceover.voice ?? "", lines: [] } : {},
    beats: [],
  };
  const doc = toOtio(tl, { flat, media, projectId: opts.projectId ?? "", title: spec.title });
  // Era's own name, not the engine's (customers never see where an engine came from).
  const meta = (doc.metadata as { ai_engine?: Record<string, unknown> } | undefined)?.ai_engine;
  if (meta) meta.generator = "Era";
  // Files inside an exported project folder stay relative ("media/…"), so the folder can be moved as a whole.
  return JSON.parse(JSON.stringify(doc).replaceAll('"file:///media/', '"media/')) as Doc;
}

/** Structural problems of a document ([] when sound). */
export function otioProblems(doc: Doc): string[] {
  return validate(doc);
}
