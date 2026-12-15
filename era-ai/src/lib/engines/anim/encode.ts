/**
 * Drawing and exporting an animated scene in the customer's browser (Phase 3): every frame is drawn from the plan
 * (stage2d.ts) by the puppet engines (puppet.ts), composited on one canvas, and encoded with WebCodecs into an MP4
 * (mediabunny, MPL-2.0, loaded with import() only when an export starts). The voices are mixed offline at each line's
 * start. Nothing runs on Era's servers and nothing here charges: the export credit is taken where any video is exported.
 *
 * Browser-only. Frames are drawn on request, never on a clock, so the file is the same film the preview shows.
 */
import type { PuppetEngine } from "./puppet.ts";
import { toScreen, type ActorFrame, type StageFrame, type View2D, type stage2d } from "./stage2d.ts";

type AnyCanvas = HTMLCanvasElement | OffscreenCanvas;
type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** One actor's puppet: its engine and the canvas it draws on (the whole figure, feet at the bottom edge). */
export type ActorDrawer = { engine: PuppetEngine; canvas: AnyCanvas };
export type Backdrop = (ctx: Ctx2D, view: View2D, W: number, H: number) => void;

/** Era's plain set: a soft wall, a floor line where the world's floor is. Used until environment packs exist. */
export const plainBackdrop: Backdrop = (ctx, view, W, H) => {
  const [, floorY] = toScreen(view, W, H, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#e9e4dc");
  g.addColorStop(1, "#cfc6b8");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  if (floorY < H) {
    ctx.fillStyle = "#b8ab98";
    ctx.fillRect(0, Math.max(0, floorY), W, H - Math.max(0, floorY));
  }
};

/** Draws one actor's puppet with its parameters into its own canvas. */
function drawActor(a: ActorFrame, d: ActorDrawer) {
  d.engine.set(a.params);
  d.engine.renderFrame();
}

/** Where an actor's puppet canvas goes on the frame (pixels): the figure's height in the world, feet on the floor. */
export function actorRect(view: View2D, W: number, H: number, a: Pick<ActorFrame, "x" | "heightM" | "seated">, canvasAspect: number) {
  const h = a.heightM * (a.seated ? 0.72 : 1) * 1.06; // a little head room in the puppet's canvas
  const w = h * canvasAspect;
  const [x0, y0] = toScreen(view, W, H, a.x - w / 2, h);
  const [x1, y1] = toScreen(view, W, H, a.x + w / 2, 0);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** Draws one stage frame onto `ctx` (W × H): the backdrop, then each actor, far to near. */
export function drawStageFrame(ctx: Ctx2D, frame: StageFrame, drawers: Map<string, ActorDrawer>, W: number, H: number, backdrop: Backdrop = plainBackdrop) {
  backdrop(ctx, frame.view, W, H);
  for (const a of frame.actors) {
    const d = drawers.get(a.actorId);
    if (!d) continue;
    drawActor(a, d);
    const r = actorRect(frame.view, W, H, a, d.canvas.width / Math.max(1, d.canvas.height));
    if (r.x > W || r.y > H || r.x + r.w < 0 || r.y + r.h < 0) continue;
    ctx.drawImage(d.canvas as CanvasImageSource, r.x, r.y, r.w, r.h);
  }
}

/** The scene's voices as one track: each clip (an audio URL) placed at its line's start, `seconds` long. */
export async function mixVoices(clips: { start: number; url: string }[], seconds: number, sampleRate = 48000, signal?: AbortSignal): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, Math.max(1, Math.ceil(seconds * sampleRate)), sampleRate);
  const gain = ctx.createGain();
  gain.gain.value = 0.9;
  gain.connect(ctx.destination);
  for (const c of clips) {
    const res = await fetch(c.url, { signal });
    if (!res.ok) throw new Error("A line's voice could not be loaded.");
    const buf = await ctx.decodeAudioData(await res.arrayBuffer());
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(gain);
    src.start(Math.max(0, c.start));
  }
  return ctx.startRendering();
}

export type ExportOptions = {
  width: number;
  height: number;
  drawers: Map<string, ActorDrawer>;
  /** Draws frame i instead of the 2D stage (the 3D renderer: renders, then copies its canvas). */
  draw?: (ctx: Ctx2D, i: number, W: number, H: number) => void;
  backdrop?: Backdrop;
  audio?: AudioBuffer | null;
  onProgress?: (done: number, total: number) => void;
  signal?: AbortSignal;
};

/** Encodes the whole scene to an MP4 in the browser. Throws when this browser cannot encode video. */
export async function exportScene(stage: Pick<ReturnType<typeof stage2d>, "fps" | "frames" | "at">, o: ExportOptions): Promise<Blob> {
  const mb = await import("mediabunny");
  const W = o.width - (o.width % 2), H = o.height - (o.height % 2);
  const canvas: AnyCanvas = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(W, H) : Object.assign(document.createElement("canvas"), { width: W, height: H });
  const ctx = canvas.getContext("2d") as Ctx2D | null;
  if (!ctx) throw new Error("This browser cannot draw the scene.");
  const vcodec = await mb.getFirstEncodableVideoCodec(["avc", "vp9", "av1"], { width: W, height: H });
  if (!vcodec) throw new Error("This browser cannot make video files. Try a recent Chrome, Edge or Safari.");
  const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }), target: new mb.BufferTarget() });
  const video = new mb.CanvasSource(canvas, { codec: vcodec, bitrate: mb.QUALITY_HIGH, keyFrameInterval: 2 });
  output.addVideoTrack(video, { frameRate: stage.fps });
  let audio: InstanceType<typeof mb.AudioBufferSource> | null = null;
  if (o.audio) {
    const acodec = await mb.getFirstEncodableAudioCodec(["aac", "opus"], { numberOfChannels: o.audio.numberOfChannels, sampleRate: o.audio.sampleRate });
    if (acodec) {
      audio = new mb.AudioBufferSource({ codec: acodec, bitrate: 160_000 });
      output.addAudioTrack(audio);
    }
  }
  await output.start();
  try {
    for (let i = 0; i < stage.frames; i++) {
      if (o.signal?.aborted) throw new DOMException("Stopped", "AbortError");
      if (o.draw) o.draw(ctx, i, W, H);
      else drawStageFrame(ctx, stage.at(i), o.drawers, W, H, o.backdrop);
      await video.add(i / stage.fps, 1 / stage.fps);
      if (i % 10 === 0) o.onProgress?.(i, stage.frames);
    }
    if (audio && o.audio) await audio.add(o.audio);
    await output.finalize();
  } catch (e) {
    await output.cancel().catch(() => {});
    throw e;
  }
  o.onProgress?.(stage.frames, stage.frames);
  const buf = (output.target as InstanceType<typeof mb.BufferTarget>).buffer;
  if (!buf) throw new Error("The video could not be finished.");
  return new Blob([buf], { type: "video/mp4" });
}
