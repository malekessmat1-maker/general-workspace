"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Clapperboard, Loader2, Play, Square } from "lucide-react";
import { handOffFootage } from "@/lib/footage-handoff";
import { VOICE_LIBRARY, voiceLabel } from "@/lib/voice/library";
import { webgpuEnginesOn } from "@/lib/engines/client-flags";
import { gate } from "@/lib/engines/anim/license";
import { BUILT_IN_LIGHT, HDRI_LOOKS } from "@/lib/engines/anim/hdri";
import { planScene, withVoices, type AnimScene, type LineVoice } from "@/lib/engines/anim/film";
import { readScript, sceneFromScript } from "@/lib/engines/anim/script";
import type { PuppetAsset } from "@/lib/engines/anim/puppet";
import type { PuppetRig } from "@/lib/engines/anim/rig";
import type { stage2d as Stage2d } from "@/lib/engines/anim/stage2d";
import type { ActorDrawer } from "@/lib/engines/anim/encode";

const VOICES = VOICE_LIBRARY.map((v) => ({ id: v.id, label: voiceLabel(v) }));
const MAX_FILE = 25 * 1024 * 1024;
const SIZE: Record<AnimScene["aspect"], [number, number]> = { "9:16": [720, 1280], "16:9": [1280, 720], "1:1": [960, 960], "4:5": [864, 1080] };

type Character = { file: File; asset: PuppetAsset | null; textures: Record<string, string>; /** A 3D VRM character's file. */ vrm?: ArrayBuffer; /** Its body motion (.vrma), optional. */ motion?: { file: File; data: ArrayBuffer } };
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Made = {
  stage: Pick<ReturnType<typeof Stage2d>, "fps" | "frames" | "seconds" | "at">;
  /** Draws frame i onto a W × H canvas (2D puppets or the 3D set). */
  draw: (ctx: Ctx, i: number, W: number, H: number) => void;
  destroy: () => void;
  audio: AudioBuffer | null;
  notes: string[];
};

/** The scene's id: from its script, so the same script is shot the same way. */
function sceneId(script: string) {
  let h = 2166136261;
  for (const c of script) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return `scene-${(h >>> 0).toString(36)}`;
}

/** A character file: a 3D VRM model (.vrm), a puppet (.iki) or an Era rig (.json: { rig, textures } with every texture inside the file). */
async function readCharacter(file: File): Promise<Character> {
  if (file.size > MAX_FILE) throw new Error(`${file.name} is larger than 25 MB.`);
  const id = file.name.replace(/\.[^.]+$/, "").slice(0, 80) || "character";
  if (/\.vrm$/i.test(file.name)) return { file, asset: null, textures: {}, vrm: await file.arrayBuffer() };
  const text = await file.text();
  if (/\.iki$/i.test(file.name)) return { file, asset: { kind: "iki", id, model: text }, textures: {} };
  let data: { rig?: PuppetRig; textures?: Record<string, string> };
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`${file.name} isn’t a character file Era can read.`);
  }
  if (!data.rig?.views?.front) throw new Error(`${file.name} isn’t a character file Era can read.`);
  const { rigProblems } = await import("@/lib/engines/anim/rig");
  const problems = rigProblems(data.rig);
  if (problems.length) throw new Error(`${file.name}: ${problems[0]}`);
  const textures = data.textures ?? {};
  // Pictures come inside the file: a character never makes the browser fetch from somewhere else.
  if (Object.values(textures).some((u) => typeof u !== "string" || !/^data:image\/(png|jpeg|webp);base64,/.test(u))) throw new Error(`${file.name}: its pictures must be inside the file (PNG, JPEG or WebP).`);
  return { file, asset: { kind: "rig", id, rig: data.rig }, textures };
}

/**
 * Animated scene (AI Video): characters talking, from a script. Drawn and encoded in the customer's browser, so it's
 * free to make; it goes into an edit, whose export takes the usual export credit. Characters are the customer's own
 * files until Era's character packs are ready. Shown only when NEXT_PUBLIC_ERA_ENGINES names "anim".
 */
export function AnimatedScenePanel() {
  const router = useRouter();
  const ids = { script: useId(), seconds: useId(), aspect: useId(), rights: useId(), light: useId() };
  const [open, setOpen] = useState(false);
  const [script, setScript] = useState("");
  const [seconds, setSeconds] = useState(15);
  const [aspect, setAspect] = useState<AnimScene["aspect"]>("9:16");
  const [chars, setChars] = useState<Record<string, Character>>({});
  const [voices, setVoices] = useState<Record<string, string>>({});
  const [rights, setRights] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [made, setMade] = useState<Made | null>(null);
  const [playing, setPlaying] = useState(false);
  const [light, setLight] = useState<string>(BUILT_IN_LIGHT);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stopRef = useRef<(() => void) | null>(null);

  const reading = readScript(script);
  const missing = reading.speakers.filter((s) => !chars[s]);
  const ready = reading.lines.length > 0 && !reading.problems.length && !missing.length && rights;

  useEffect(() => () => {
    stopRef.current?.();
    made?.destroy();
  }, [made]);

  async function pick(speaker: string, file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      const c = await readCharacter(file);
      setChars((m) => ({ ...m, [speaker]: c }));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function pickMotion(speaker: string, file: File | undefined) {
    if (!file) return;
    setError(null);
    if (!/\.vrma$/i.test(file.name)) return setError(`${file.name} isn’t a body motion file (.vrma).`);
    if (file.size > MAX_FILE) return setError(`${file.name} is larger than 25 MB.`);
    const data = await file.arrayBuffer();
    setChars((m) => (m[speaker] ? { ...m, [speaker]: { ...m[speaker], motion: { file, data } } } : m));
  }

  async function voiceLines(scene: AnimScene, speakerOf: Map<string, string>, signal: AbortSignal) {
    const out: Record<string, LineVoice & { url: string }> = {};
    for (const [i, l] of scene.lines.entries()) {
      setBusy(`Voicing line ${i + 1} of ${scene.lines.length}…`);
      const speaker = speakerOf.get(l.actorId)!;
      const res = await fetch("/api/generate-voiceover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: l.text, voice: voices[speaker] ?? VOICES[reading.speakers.indexOf(speaker) % VOICES.length]?.id }),
        signal,
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { duration: number; words: LineVoice["words"]; audioUrl: string };
      out[l.lineId] = { duration: data.duration, words: data.words ?? [], url: data.audioUrl };
    }
    return out;
  }

  async function make() {
    stopRef.current?.();
    made?.destroy();
    setMade(null);
    setError(null);
    const ctrl = new AbortController();
    try {
      setBusy("Reading the script…");
      const assetIds = Object.fromEntries(reading.speakers.map((s) => [s, chars[s].asset?.id ?? chars[s].file.name.replace(/\.[^.]+$/, "").slice(0, 80)]));
      const kinds = new Set(reading.speakers.map((s) => (chars[s].vrm ? "3d" : "2d")));
      if (kinds.size > 1) throw new Error("A scene is all 3D characters (.vrm) or all 2D ones (.iki or rig files), not a mix.");
      const look3d = kinds.has("3d");
      const licence = gate(Object.values(assetIds), Object.values(assetIds).map((id) => ({ id, kind: "model" as const, spdx: "LicenseRef-customer-owned", source: "customer upload", author: "customer", sha256: "", byo: true })));
      if (!licence.ok) throw new Error("These characters can’t be used.");
      let scene = sceneFromScript(reading, { id: sceneId(script), seconds, aspect, assetIds });
      const speakerOf = new Map(reading.speakers.map((s) => [scene.actors[reading.speakers.indexOf(s)].actorId, s]));
      const notes: string[] = [];
      const voiced = await voiceLines(scene, speakerOf, ctrl.signal).catch(() => null);
      let clips: { start: number; url: string }[] = [];
      if (voiced) {
        const v = withVoices(scene, voiced);
        scene = v.scene;
        clips = Object.entries(v.starts).map(([lineId, start]) => ({ start, url: voiced[lineId].url }));
      } else {
        notes.push("The voices couldn’t be made, so the scene is silent with its timing estimated.");
      }
      setBusy("Planning the shots…");
      const plan = planScene(scene);
      if (plan.dropped.length) notes.push(`${plan.dropped.length === 1 ? "One line" : `${plan.dropped.length} lines`} didn’t fit in ${seconds} seconds and ${plan.dropped.length === 1 ? "was" : "were"} left out.`);
      const kept = new Set(plan.lines.map((l) => l.lineId));
      clips = clips.filter((c, i) => kept.has(scene.lines[i]?.lineId ?? ""));
      const { mixVoices, drawStageFrame } = await import("@/lib/engines/anim/encode");
      setBusy("Loading the characters…");
      let m: Made;
      const audio = clips.length ? await mixVoices(clips, plan.seconds, 48000, ctrl.signal) : null;
      if (look3d) {
        const [{ stage3d }, { VrmStage }] = await Promise.all([import("@/lib/engines/anim/stage3d"), import("@/lib/engines/anim/vrm-stage")]);
        const [w, h] = SIZE[aspect];
        const set = new VrmStage(w, h, { webgpu: webgpuEnginesOn() });
        if (light !== BUILT_IN_LIGHT) {
          setBusy("Setting up the light…");
          await set.setLight(light).catch(() => notes.push("That lighting couldn’t be loaded, so the scene uses the studio light."));
        }
        await set.load(plan.scene.actors.map((a) => {
          const c = chars[speakerOf.get(a.actorId)!];
          return { actorId: a.actorId, x: a.x, z: a.z, yawDeg: a.yawDeg, heightM: a.heightM, file: c.vrm!, name: c.file.name, ...(c.motion ? { motion: { file: c.motion.data, name: c.motion.file.name } } : {}) };
        }), plan.scene.fps);
        const stage = stage3d(plan);
        m = {
          stage, audio, notes,
          draw: (ctx, i, W, H) => { set.render(stage.at(i)); ctx.drawImage(set.canvas, 0, 0, W, H); },
          destroy: () => set.destroy(),
        };
      } else {
        const [{ stage2d }, { createPuppetEngine }] = await Promise.all([import("@/lib/engines/anim/stage2d"), import("@/lib/engines/anim/puppet")]);
        const drawers = new Map<string, ActorDrawer>();
        for (const a of plan.scene.actors) {
          const c = chars[speakerOf.get(a.actorId)!];
          const canvas = document.createElement("canvas");
          canvas.width = 512;
          canvas.height = 1024;
          const { engine } = await createPuppetEngine(canvas, c.asset!, { textureUrl: (id) => c.textures[id] ?? "" });
          drawers.set(a.actorId, { engine, canvas });
        }
        const stage = stage2d(plan);
        m = {
          stage, audio, notes,
          draw: (ctx, i, W, H) => drawStageFrame(ctx, stage.at(i), drawers, W, H),
          destroy: () => drawers.forEach((d) => d.engine.destroy()),
        };
      }
      setMade(m);
      requestAnimationFrame(() => paint(m, 0));
    } catch (e) {
      setError((e as Error).message || "The scene couldn’t be made.");
    } finally {
      setBusy(null);
    }
  }

  async function paint(m: Made, frame: number) {
    const c = canvasRef.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    m.draw(ctx, frame, c.width, c.height);
  }

  async function play() {
    if (!made) return;
    if (playing) return stopRef.current?.();
    const c = canvasRef.current, ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const ac = new AudioContext();
    let src: AudioBufferSourceNode | null = null;
    if (made.audio) {
      src = ac.createBufferSource();
      src.buffer = made.audio;
      src.connect(ac.destination);
      src.start();
    }
    const t0 = ac.currentTime;
    let raf = 0;
    const stop = () => {
      cancelAnimationFrame(raf);
      src?.stop();
      void ac.close();
      setPlaying(false);
      stopRef.current = null;
    };
    stopRef.current = stop;
    setPlaying(true);
    const tick = () => {
      const f = Math.floor((ac.currentTime - t0) * made.stage.fps);
      if (f >= made.stage.frames) return stop();
      made.draw(ctx, f, c.width, c.height);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }

  async function sendToEdit() {
    if (!made) return;
    stopRef.current?.();
    setError(null);
    try {
      const { exportScene } = await import("@/lib/engines/anim/encode");
      const [w, h] = SIZE[aspect];
      const blob = await exportScene(made.stage, {
        width: w,
        height: h,
        drawers: new Map(),
        draw: made.draw,
        audio: made.audio,
        onProgress: (d, t) => setBusy(`Making the video… ${Math.round((d / t) * 100)}%`),
      });
      handOffFootage([new File([blob], "animated-scene.mp4", { type: "video/mp4" })]);
      router.push("/edit");
    } catch (e) {
      setError((e as Error).message || "The video couldn’t be made in this browser.");
    } finally {
      setBusy(null);
    }
  }

  const [w, h] = SIZE[aspect];
  return (
    <section aria-labelledby="anim-scene" className="rounded-[18px] border border-line bg-raised p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="anim-scene" className="t-h3">Animated scene</h2>
          <p className="mt-1 text-sm text-muted">Your characters talking, from a script. Free to make; putting it in an edit and exporting uses one export credit, like any video.</p>
        </div>
        {!open && (
          <button type="button" onClick={() => setOpen(true)} className="inline-flex h-11 items-center gap-2 rounded-full border border-line-strong px-5 text-sm font-medium">
            <Clapperboard className="size-4" aria-hidden /> Start a scene
          </button>
        )}
      </div>
      {open && (
        <div className="mt-4 space-y-4">
          <div>
            <label htmlFor={ids.script} className="block text-sm font-medium">Script</label>
            <textarea
              id={ids.script}
              value={script}
              onChange={(e) => setScript(e.target.value.slice(0, 8000))}
              rows={5}
              dir="auto"
              placeholder={"Maya: Did you bring the map?\nSam: It might be in the boot."}
              className="mt-1 block w-full resize-y rounded-xl border border-line-strong bg-bg px-3 py-2 text-[1rem] outline-none focus:border-[var(--focus)]"
            />
            <p className="mt-1 text-xs text-muted">One line each: the character’s name, a colon, then what they say. Up to 6 characters.</p>
            {reading.problems.map((p) => <p key={p} className="mt-1 text-sm text-danger">{p}</p>)}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor={ids.seconds} className="text-sm font-medium">Length</label>
            <select id={ids.seconds} value={seconds} onChange={(e) => setSeconds(Number(e.target.value))} className="h-11 rounded-full border border-line-strong bg-bg px-3 text-sm">
              {[10, 15, 20, 30, 45, 60].map((s) => <option key={s} value={s}>{s} seconds</option>)}
            </select>
            <label htmlFor={ids.aspect} className="text-sm font-medium">Shape</label>
            <select id={ids.aspect} value={aspect} onChange={(e) => setAspect(e.target.value as AnimScene["aspect"])} className="h-11 rounded-full border border-line-strong bg-bg px-3 text-sm">
              <option value="9:16">Vertical 9:16</option>
              <option value="16:9">Wide 16:9</option>
              <option value="1:1">Square 1:1</option>
              <option value="4:5">Portrait 4:5</option>
            </select>
          </div>
          {reading.speakers.length > 0 && (
            <ul className="space-y-2">
              {reading.speakers.map((s, i) => (
                <li key={s} className="flex flex-wrap items-center gap-3 text-sm">
                  <span className="min-w-24 font-medium" dir="auto">{s}</span>
                  <label className="inline-flex h-11 cursor-pointer items-center rounded-full border border-line-strong px-4">
                    {chars[s] ? chars[s].file.name : "Choose character file"}
                    <input type="file" accept=".vrm,.iki,.json,application/json" className="sr-only" onChange={(e) => void pick(s, e.target.files?.[0])} />
                  </label>
                  {chars[s]?.vrm && (
                    <label className="inline-flex h-11 cursor-pointer items-center rounded-full border border-line px-4 text-muted" title="Optional: a body motion for this character (.vrma). Without one, they gesture as they talk.">
                      {chars[s].motion ? chars[s].motion!.file.name : "Body motion (optional)"}
                      <input type="file" accept=".vrma" className="sr-only" onChange={(e) => void pickMotion(s, e.target.files?.[0])} />
                    </label>
                  )}
                  <select aria-label={`Voice for ${s}`} value={voices[s] ?? VOICES[i % VOICES.length]?.id} onChange={(e) => setVoices((v) => ({ ...v, [s]: e.target.value }))} className="h-11 rounded-full border border-line-strong bg-bg px-3 text-sm">
                    {VOICES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
                  </select>
                </li>
              ))}
            </ul>
          )}
          {reading.speakers.some((s) => chars[s]?.vrm) && (
            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor={ids.light} className="text-sm font-medium">Lighting</label>
              <select id={ids.light} value={light} onChange={(e) => setLight(e.target.value)} className="h-11 rounded-full border border-line-strong bg-bg px-3 text-sm">
                <option value={BUILT_IN_LIGHT}>Studio</option>
                {HDRI_LOOKS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
              </select>
            </div>
          )}
          <label htmlFor={ids.rights} className="flex items-start gap-2 text-sm">
            <input id={ids.rights} type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} className="mt-1" />
            These characters are mine, or I have the rights to use them in my videos.
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => void make()} disabled={!ready || !!busy} className="inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 font-medium text-on-accent disabled:opacity-40">
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Clapperboard className="size-4" aria-hidden />} Make the scene
            </button>
            {missing.length > 0 && reading.lines.length > 0 && <span className="text-sm text-muted">Choose a character file for {missing.join(", ")}.</span>}
          </div>
          <div aria-live="polite">
            {busy && <p className="text-sm text-muted" role="status">{busy}</p>}
            {error && <p className="text-sm text-danger" role="alert">{error}</p>}
          </div>
          {made && (
            <div className="space-y-3">
              <canvas ref={canvasRef} width={w / 2} height={h / 2} className="mx-auto block max-h-[70vh] w-auto max-w-full rounded-xl bg-black" style={{ aspectRatio: `${w} / ${h}` }} />
              {made.notes.map((n) => <p key={n} className="text-sm text-muted">{n}</p>)}
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => void play()} className="inline-flex h-11 items-center gap-2 rounded-full border border-line-strong px-5 text-sm font-medium">
                  {playing ? <Square className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />} {playing ? "Stop" : "Play"}
                </button>
                <button type="button" onClick={() => void sendToEdit()} disabled={!!busy} className="inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 font-medium text-on-accent disabled:opacity-40">
                  Use in an edit
                </button>
                <span className="text-xs text-muted">{Math.round(made.stage.seconds)} seconds</span>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
