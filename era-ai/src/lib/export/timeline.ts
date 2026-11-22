/**
 * The editable project: an Era edit (its render spec) laid out as a multi-track timeline that Premiere Pro, DaVinci
 * Resolve and Final Cut Pro can open (lib/export/fcpxml.ts, xmeml.ts, edl.ts write it out). Everything is in whole
 * frames of the edit's frame rate; every file the timeline points at is a path inside the project's zip
 * (media/…), which lib/export/package.ts fills.
 *
 * Tracks, bottom to top:
 *   V1 the footage (cuts, speed, punch-ins) with its own sound on A1
 *   V2 b-roll, photos and logos
 *   V3 motion graphics: transparent ProRes 4444 overlays (Era Box draws them when a project is exported; see
 *      lib/export/overlays.ts), else clips of the finished video
 *   V4 text pops: transparent overlays, else editable titles
 *   V5 captions as editable titles (also captions.srt)
 *   V6 the finished Era video, switched off: a reference to compare against
 *   A2 voiceover · A3 music · A4 sound effects
 */
import type { RenderSpec } from "../../../sandbox/render/src/types.ts";
import { SFX_SOUNDS } from "../render/sfx.ts";
import { brollIndex } from "../claude/broll.ts";

export type MediaKind = "video" | "image" | "audio";

export type ProjectMedia = {
  id: string;
  /** Path inside the zip, e.g. "media/footage/clip-1.mp4". */
  path: string;
  kind: MediaKind;
  /** Whether a video file also carries sound (footage does; stock b-roll is used silent). */
  hasAudio: boolean;
  /** Frames the timeline uses from the file (from its start); the file may be longer. */
  durationF: number;
  /** Where Era gets the file (lib/export/package.ts resolves it). */
  source: MediaSource;
  /** Licence and author, for LICENSES.txt. */
  credit?: string;
};

export type MediaSource =
  | { kind: "footage"; clip: number }
  | { kind: "broll"; index: number }
  | { kind: "key"; key: string }
  | { kind: "url"; url: string }
  | { kind: "render" }
  /** A transparent overlay from the export's overlays tar (lib/export/overlays.ts). */
  | { kind: "overlay"; file: string };

export type VideoTrack = "V1" | "V2" | "V3" | "V4" | "V5" | "V6";
export type AudioTrack = "A1" | "A2" | "A3" | "A4";

export type ProjectClip = {
  media: string;
  track: VideoTrack | AudioTrack;
  name: string;
  /** First timeline frame. */
  startF: number;
  durationF: number;
  /** First source frame. */
  inF: number;
  /** Playback speed (1 = normal). */
  speed: number;
  /** Linear gain (1 = unchanged). */
  volume: number;
  /** Punch-in scale (1 = none). */
  scale: number;
  enabled: boolean;
};

export type ProjectTitle = { track: "V3" | "V4" | "V5"; kind: "caption" | "pop" | "graphic"; startF: number; durationF: number; text: string };
export type ProjectMarker = { atF: number; name: string; note?: string };

export type Project = {
  name: string;
  width: number;
  height: number;
  fps: number;
  durationF: number;
  media: ProjectMedia[];
  clips: ProjectClip[];
  titles: ProjectTitle[];
  markers: ProjectMarker[];
  /** Plain-language notes for the README: what could not be carried over exactly. */
  notes: string[];
};

export type TimelineOptions = {
  /** The finished render exists (its file goes in the zip as media/era-render.mp4). */
  hasRender: boolean;
  /** File names of the customer's uploaded clips, in clip order (for friendly names in the editor). */
  clipNames?: string[];
  /** The transparent overlays made for this render (the tar's manifest), by scene index. */
  overlays?: OverlayEntry[];
};

/** One overlay file of the overlays tar: scene `scene` of the spec, drawn alone over nothing. */
export type OverlayEntry = { scene: number; file: string; startFrame: number; frames: number };

/** The scenes Era Box draws as overlay files: motion graphics and text pops without their own media (render.mjs). */
export function overlaySceneIndexes(spec: RenderSpec): number[] {
  if (spec.launch) return [];
  return spec.scenes.flatMap((sc, i) => (!sc.media && (sc.type === "text" || sc.type === "graphic") ? [i] : []));
}

const MAX_TITLE = 200;
const clean = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/\s+/g, " ").trim();
const safeFile = (s: string, fallback: string) => {
  const base = s.replace(/\.[a-z0-9]{1,5}$/i, "").normalize("NFKD").replace(/[^\w.-]+/g, "-").replace(/-+/g, "-").replace(/^[-.]+|[-.]+$/g, "").slice(0, 60);
  return base || fallback;
};

/** The extension a URL or key ends in, if it's a known media one. */
export function extOf(urlOrKey: string, fallback: string): string {
  const m = /\.([a-z0-9]{2,5})(?:$|[?#])/i.exec(urlOrKey.split("?")[0] ?? "");
  const e = m?.[1]?.toLowerCase();
  return e && /^(mp4|mov|m4v|webm|jpg|jpeg|png|webp|gif|mp3|m4a|aac|wav|ogg|flac|opus)$/.test(e) ? (e === "jpeg" ? "jpg" : e) : fallback;
}

/** A library sound's WAV (NLEs don't open Ogg Opus): Epoch serves `<id>.wav` next to `<id>.ogg`. */
export function sfxWavUrl(url: string): string {
  return url.replace(/\.ogg(\?|$)/i, ".wav$1");
}

export function buildProject(spec: RenderSpec, opts: TimelineOptions): Project {
  const fps = spec.fps;
  const total = spec.durationInFrames;
  const f = (s: number) => Math.max(0, Math.round(s * fps));
  const media: ProjectMedia[] = [];
  const clips: ProjectClip[] = [];
  const titles: ProjectTitle[] = [];
  const markers: ProjectMarker[] = [];
  const notes: string[] = [];
  const usedPaths = new Set<string>();
  const uniquePath = (p: string) => {
    let out = p, n = 2;
    while (usedPaths.has(out)) out = p.replace(/(\.[a-z0-9]+)$/i, `-${n++}$1`);
    usedPaths.add(out);
    return out;
  };
  const addMedia = (m: Omit<ProjectMedia, "id" | "path"> & { path: string }) => {
    const id = `m${media.length + 1}`;
    media.push({ ...m, id, path: uniquePath(m.path) });
    return id;
  };
  const clipAt = (c: Partial<ProjectClip> & Pick<ProjectClip, "media" | "track" | "name" | "startF" | "durationF">): ProjectClip => {
    const end = Math.min(total, c.startF + c.durationF);
    return { inF: 0, speed: 1, volume: 1, scale: 1, enabled: true, ...c, durationF: Math.max(0, end - c.startF) };
  };

  // V1 / A1: the footage.
  if (spec.hasFootage && !spec.launch) {
    const n = Math.max(1, spec.sources ?? 1);
    const ids: string[] = [];
    for (let i = 0; i < n; i++) {
      const used = spec.segments.filter((s) => (s.src ?? 0) === i);
      const runs = spec.segments.flatMap((s) => (s.pic ?? []).filter((p) => (p.src ?? s.src ?? 0) === i));
      const durationF = Math.max(1, ...used.map((s) => Math.ceil(s.srcOut * fps)), ...runs.map((p) => Math.ceil(p.srcIn * fps) + p.frames));
      const name = safeFile(opts.clipNames?.[i] ?? "", `clip-${i + 1}`);
      ids.push(addMedia({ path: `media/footage/${name}.mp4`, kind: "video", hasAudio: true, durationF, source: { kind: "footage", clip: i } }));
    }
    spec.segments.forEach((s, k) => {
      const c = {
        media: ids[s.src ?? 0], name: `Cut ${k + 1}`, startF: s.startFrame, durationF: s.frames, inF: f(s.srcIn),
        speed: s.speed && s.speed > 0 ? s.speed : 1, volume: s.volume ?? 1, scale: s.zoom > 0 ? s.zoom : 1,
      };
      // A piece with picture runs (J/L cuts, speaker switching): the picture is cut on its own on V1, the sound
      // stays one clip on A1, so the editor sees the split cut as it is.
      if (s.pic?.length && (s.speed ?? 1) === 1) {
        let at = s.startFrame;
        s.pic.forEach((p, j) => {
          clips.push(clipAt({ ...c, media: ids[p.src ?? s.src ?? 0], name: `Cut ${k + 1}${s.pic!.length > 1 ? `.${j + 1}` : ""}`, startF: at, durationF: p.frames, inF: f(p.srcIn), track: "V1" }));
          at += p.frames;
        });
        clips.push(clipAt({ ...c, track: "A1", scale: 1 }));
        return;
      }
      clips.push(clipAt({ ...c, track: "V1" }), clipAt({ ...c, track: "A1", scale: 1 }));
    });
    if (spec.segments.some((s) => s.pic?.some((p) => p.crop))) notes.push("Speaker close-ups are cut on V1 at full frame: set each one's crop (Scale/Position) on the person talking, or keep the wide shot.");
    if (spec.segments.some((s) => s.look && s.look !== "natural")) notes.push("Colour looks chosen in Era (warm, mono, film…) are not carried over: grade the footage in your editor.");
    if (spec.transitions?.length) {
      for (const t of spec.transitions) markers.push({ atF: f(t.at), name: `Transition: ${t.kind.replace(/_/g, " ")}`, note: "Era drew this transition over the cut. Add your own here." });
    }
  }

  // The finished video: a switched-off reference on V6, and (without overlays) the source of motion graphics on V3.
  const renderId = opts.hasRender
    ? addMedia({ path: "media/era-render.mp4", kind: "video", hasAudio: true, durationF: total, source: { kind: "render" } })
    : null;

  // A launch film is all motion graphics: the finished video on V1, a marker per scene.
  if (spec.launch) {
    if (renderId) clips.push(clipAt({ media: renderId, track: "V1", name: spec.title, startF: 0, durationF: total }), clipAt({ media: renderId, track: "A1", name: spec.title, startF: 0, durationF: total }));
    for (const sc of spec.launch.scenes) {
      markers.push({ atF: f(sc.start), name: clean(sc.title ?? sc.kind.replace(/_/g, " ")).slice(0, 80) || "Scene", ...(sc.say ? { note: clean(sc.say).slice(0, 300) } : {}) });
    }
    notes.push("This is a launch film: every shot is a motion graphic, so the timeline holds the finished film with a marker at each scene.");
    return { name: spec.title, width: spec.width, height: spec.height, fps, durationF: total, media, clips, titles, markers, notes };
  }

  if (renderId) clips.push(clipAt({ media: renderId, track: "V6", name: "Era render (reference)", startF: 0, durationF: total, enabled: false }));

  // V2 / V3 / V4: scenes.
  const overlayFor = new Map((opts.overlays ?? []).filter((o) => /^overlay-\d+\.mov$/.test(o.file)).map((o) => [o.scene, o]));
  let graphicsFromRender = 0, graphicsAsTitles = 0, logosSkipped = 0, overlaysPlaced = 0;
  spec.scenes.forEach((sc, k) => {
    const startF = f(sc.start), durationF = Math.max(1, f(sc.end) - startF);
    const label = clean(sc.keywords.join(" · ")) || (sc.type === "broll" ? "B-roll" : "Graphic");
    if (sc.transition && startF > 0) markers.push({ atF: startF, name: `Section: ${label}`.slice(0, 80) });
    const m = sc.media;
    if (m) {
      const isSvg = m.kind === "logo" && /\.svg(\?|$)/i.test(m.url) || m.url.startsWith("data:image/svg");
      if (isSvg) {
        logosSkipped++;
        markers.push({ atF: startF, name: `Logo: ${label}`.slice(0, 80), note: "Era showed a brand logo here (vector logos don't import into editors)." });
      } else {
        const kind: MediaKind = m.kind === "video" ? "video" : "image";
        const ext = kind === "video" ? "mp4" : extOf(m.url || m.key || "", "jpg");
        const own = brollIndex(m.url);
        const src: MediaSource = own !== null ? { kind: "broll", index: own } : m.key && !/^https:/.test(m.url) ? { kind: "key", key: m.key } : { kind: "url", url: m.url };
        const id = addMedia({
          path: `media/broll/${String(k + 1).padStart(2, "0")}-${safeFile(label, "broll")}.${ext}`, kind, hasAudio: false,
          durationF, source: src, credit: m.credit,
        });
        clips.push(clipAt({ media: id, track: "V2", name: label, startF, durationF }));
        return;
      }
    }
    const ov = overlayFor.get(k);
    if (ov && ov.frames > 0) {
      overlaysPlaced++;
      const kindLabel = sc.type === "text" ? "Text" : "Graphic";
      const id = addMedia({
        path: `media/graphics/${String(k + 1).padStart(2, "0")}-${safeFile(label, kindLabel.toLowerCase())}.mov`, kind: "video", hasAudio: false,
        durationF: ov.frames, source: { kind: "overlay", file: ov.file },
      });
      clips.push(clipAt({ media: id, track: sc.type === "text" ? "V4" : "V3", name: `${kindLabel}: ${label}`.slice(0, 80), startF: ov.startFrame, durationF: ov.frames }));
      return;
    }
    if (sc.type === "text") {
      titles.push({ track: "V4", kind: "pop", startF, durationF, text: label.slice(0, MAX_TITLE) });
    } else if (renderId) {
      graphicsFromRender++;
      clips.push(clipAt({ media: renderId, track: "V3", name: `Graphic: ${label}`.slice(0, 80), startF, durationF, inF: startF }));
    } else {
      graphicsAsTitles++;
      titles.push({ track: "V3", kind: "graphic", startF, durationF, text: label.slice(0, MAX_TITLE) });
    }
  });
  if (overlaysPlaced) notes.push(`${overlaysPlaced} motion graphic${overlaysPlaced === 1 ? " and text pop is a" : "s and text pops are"} transparent ProRes 4444 clip${overlaysPlaced === 1 ? "" : "s"} on V3 and V4: move, trim, scale or swap them like any clip.`);
  if (graphicsFromRender) notes.push(`${graphicsFromRender} motion graphic${graphicsFromRender === 1 ? " is a clip" : "s are clips"} of the finished video on V3 (with everything under them drawn in). Move, trim or replace them like any clip.`);
  if (graphicsAsTitles) notes.push(`${graphicsAsTitles} motion graphic${graphicsAsTitles === 1 ? " is" : "s are"} a placeholder title on V3: render the video in Era first to get the graphic itself.`);
  if (logosSkipped) notes.push(`${logosSkipped} brand logo${logosSkipped === 1 ? " is" : "s are"} marked on the timeline instead of placed (vector logos don't import).`);
  if (spec.zooms.length && spec.hasFootage) notes.push("Punch-ins are set as Scale on the footage clips.");

  // V5: captions.
  for (const c of spec.captions) {
    const startF = f(c.start), durationF = Math.max(1, f(c.end) - startF);
    titles.push({ track: "V5", kind: "caption", startF, durationF, text: clean(c.text).slice(0, MAX_TITLE) });
  }

  // A2: voiceover.
  const vo = spec.voiceover;
  if (vo?.key || (vo?.url && /^https:/.test(vo.url))) {
    const id = addMedia({
      path: `media/audio/voiceover.${extOf(vo.key ?? vo.url ?? "", "mp3")}`, kind: "audio", hasAudio: true, durationF: total,
      source: vo.key ? { kind: "key", key: vo.key } : { kind: "url", url: vo.url! },
    });
    clips.push(clipAt({ media: id, track: "A2", name: "Voiceover", startF: 0, durationF: total }));
  }

  // A3: music, under the voice (Era ducks it automatically; here it sits at the level Era starts it at).
  const music = spec.music;
  if (music?.url && /^https:/.test(music.url)) {
    const id = addMedia({ path: `media/audio/music.${extOf(music.url, "mp3")}`, kind: "audio", hasAudio: true, durationF: total, source: { kind: "url", url: music.url }, credit: music.credit });
    clips.push(clipAt({ media: id, track: "A3", name: `Music: ${clean(music.query)}`.slice(0, 80), startF: 0, durationF: total, volume: music.volume ?? (spec.hasFootage ? 0.25 : 0.6) }));
    notes.push("Era lowers the music under speech automatically; in the project it sits at one steady level. If the track is shorter than the video, loop it.");
  }

  // A4: sound effects (library recordings, as WAV).
  const byId = new Map(SFX_SOUNDS.map((s) => [s.id, s]));
  const sfxIds = new Map<string, string>();
  let synthesized = 0;
  for (const cue of spec.sfx ?? []) {
    if (!cue.url || !/^https:/.test(cue.url)) {
      synthesized++;
      continue;
    }
    const known = cue.id ? byId.get(cue.id) : undefined;
    const lenF = Math.max(1, Math.ceil(((known?.durationMs ?? 1500) / 1000) * fps));
    const wav = sfxWavUrl(cue.url);
    let id = sfxIds.get(wav);
    if (!id) {
      id = addMedia({ path: `media/sfx/${safeFile(cue.id ?? "sound", "sound")}.wav`, kind: "audio", hasAudio: true, durationF: lenF, source: { kind: "url", url: wav }, credit: "Sound effect from Era's library (CC0 or Era's own)" });
      sfxIds.set(wav, id);
    }
    clips.push(clipAt({ media: id, track: "A4", name: `SFX: ${cue.id ?? cue.sound}`.slice(0, 80), startF: f(cue.at), durationF: lenF, volume: cue.gain ?? 1 }));
  }
  if (synthesized) notes.push(`${synthesized} sound effect${synthesized === 1 ? " was" : "s were"} synthesized during Era's render and ${synthesized === 1 ? "is" : "are"} only in the finished video (V6).`);

  // The hook: the first three seconds.
  markers.push({ atF: 0, name: "Hook", note: "The first 3 seconds: what keeps viewers watching." });
  markers.sort((a, b) => a.atF - b.atF);
  return { name: spec.title, width: spec.width, height: spec.height, fps, durationF: total, media, clips: clips.filter((c) => c.durationF > 0), titles, markers, notes };
}

/** Frames as HH:MM:SS:FF (non-drop-frame). */
export function timecode(frames: number, fps: number): string {
  const r = Math.round(fps);
  const ff = frames % r, s = Math.floor(frames / r);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}:${p(ff)}`;
}
