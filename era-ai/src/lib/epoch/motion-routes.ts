import { z } from "zod";
import { rateLimit } from "../rate-limit.ts";
import { EpochError, friendlyEpochError, type EpochClient } from "./client.ts";
import { MOTION_FEATURES, type EpochFeature } from "./features.ts";
import { publicGenJob, type EpochGen, type GenStore, type StartRefusal } from "./jobs.ts";
import {
  ASPECTS,
  ASSET_ID,
  ENGINE_UNAVAILABLE,
  EXPLAINER_LANGUAGES,
  IMAGE_TYPES,
  ITEM_ID,
  MAX_STILL_BYTES,
  TIMELINE_ID,
  customerText,
  imageMatches,
  motionErrorText,
  publicCameraPresets,
  publicScenes,
  publicVfxPresets,
  retitlePatch,
  swapPatches,
  swapRefusal,
  timelineSummary,
} from "./motion.ts";

/**
 * The /api/epoch/motion/* routes: explainers, their scenes and chat edits, camera moves, animated stills, sketches
 * and effects. Written against injected dependencies like routes.ts (route.ts files are thin wrappers, server.ts wires
 * the real ones), so they are tested without Next, a database or Epoch.
 *
 * Every call to Era's engine goes from here with the service token and X-Epoch-User = the signed-in customer, never
 * from the browser; the engine keeps each customer's timelines and assets to themselves. A tool that isn't switched
 * on for the customer answers 404 before anything is sent; one that is switched on while the engine doesn't answer
 * answers 503 with a plain message (the pages show it instead of a blank screen).
 *
 * Credits: nothing here charges any. Era's engine makes all of it on its own rules (no model), like the style library
 * and engine exports, which are free today. The owner decides whether that stays so (HANDOVER.md §14).
 */

export type MotionAccount = { id: string; isAdmin: boolean; unlimited?: boolean };

export type MotionDeps = {
  account: () => Promise<MotionAccount | null>;
  /** The features switched on for this customer and whether the engine answers (features.ts featureAccessForAccount). */
  access: (a: MotionAccount) => Promise<{ enabled: readonly EpochFeature[]; healthy: boolean }>;
  client: Pick<
    EpochClient,
    | "explainerStyles" | "createExplainer" | "timeline" | "scenes" | "addScene" | "patchScene" | "deleteScene" | "sceneVoiceover"
    | "reviseText" | "undo" | "cameraPresets" | "applyCamera" | "vfxPresets" | "applyVfx" | "animateImage" | "animateSketch"
    | "upload" | "waitReady" | "timelineAssetUrl"
  >; // prettier-ignore
  /** Era's records of engine exports (jobs.ts); left out, the export route answers 404. */
  store?: GenStore;
  gen?: EpochGen;
  siteUrl?: string;
};

const NO_STORE = { "Cache-Control": "private, no-store" };
const json = (body: unknown, status = 200, headers: Record<string, string> = NO_STORE) => Response.json(body, { status, headers });
const err = (status: number, message: string, extra: Record<string, unknown> = {}) => json({ error: message, ...extra }, status);
const notFound = () => err(404, "Not found.");

function sameOrigin(req: Request, siteUrl?: string): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(req.url).host || origin === siteUrl;
  } catch {
    return false;
  }
}

function limited(bucket: string, userId: string, max: number): Response | null {
  const r = rateLimit(`motion-${bucket}:${userId}`, max, 60_000);
  return r.ok ? null : json({ error: "Too many requests. Please wait a moment and try again." }, 429, { ...NO_STORE, "Retry-After": String(r.retryAfter) });
}

async function body<T>(req: Request, schema: z.ZodType<T>, max = 8_000): Promise<T | Response> {
  let raw: unknown;
  try {
    const text = await req.text();
    if (text.length > max) return err(413, "Request too large.");
    raw = text ? JSON.parse(text) : {};
  } catch {
    return err(400, "Invalid request body.");
  }
  const parsed = schema.safeParse(raw);
  return parsed.success ? parsed.data : err(400, parsed.error.issues[0]?.message ?? "Invalid request.");
}

/** Engine failures as Era's customers should read them. Down (5xx, auth, network) is a 503 with the unavailable text. */
function failure(e: unknown): Response {
  if (!(e instanceof EpochError)) return err(503, ENGINE_UNAVAILABLE, { code: "engine_unavailable" });
  if (e.status >= 500 || e.status === 401 || e.status === 402 || e.status === 403) return err(503, ENGINE_UNAVAILABLE, { code: "engine_unavailable" });
  const status = e.status === 404 ? 404 : e.status === 409 ? 409 : e.status === 413 ? 413 : e.status === 429 ? 429 : 422;
  return err(status, motionErrorText(e, friendlyEpochError), { code: e.code });
}

function refusal(r: StartRefusal): Response {
  if (r.error === "payment_past_due") return err(402, "Your last plan payment didn't go through, so new jobs are paused.", { code: "payment_past_due" });
  return notFound();
}

const aspect = z.enum(ASPECTS);
const sceneNumber = z.coerce.number().int().min(1).max(200);
const text = (max: number, msg?: string) => z.string().trim().max(max, msg ?? `Up to ${max} characters.`);

export function createMotionRoutes(d: MotionDeps) {
  /** The customer, if one of `features` is switched on for them and the engine answers; otherwise the response to send. */
  async function gate(req: Request, features: readonly EpochFeature[], write = false): Promise<{ account: MotionAccount; enabled: readonly EpochFeature[] } | Response> {
    if (write && !sameOrigin(req, d.siteUrl)) return err(403, "Cross-site request blocked.");
    const account = await d.account();
    if (!account) return err(401, "Log in first.", { code: "auth_required" });
    const a = await d.access(account).catch(() => ({ enabled: [] as EpochFeature[], healthy: false }));
    if (!features.some((f) => a.enabled.includes(f))) return notFound();
    if (!a.healthy) return err(503, ENGINE_UNAVAILABLE, { code: "engine_unavailable" });
    return { account, enabled: a.enabled };
  }

  const timelineOk = (id: string) => TIMELINE_ID.test(id);

  async function scenesOf(userId: string, id: string) {
    return publicScenes(await d.client.scenes(userId, id));
  }

  return {
    /** What the Motion pages offer: explainer structures, styles and languages; camera moves; effects. */
    async catalogue(req: Request): Promise<Response> {
      const g = await gate(req, MOTION_FEATURES);
      if (g instanceof Response) return g;
      const on = (f: EpochFeature) => g.enabled.includes(f);
      const uid = g.account.id;
      try {
        const [ex, cam, fx] = await Promise.all([
          on("explainer") ? d.client.explainerStyles(uid) : null,
          on("camera") ? d.client.cameraPresets(uid) : null,
          on("vfx") ? d.client.vfxPresets(uid) : null,
        ]);
        const pick = <T extends { id?: unknown; label?: unknown; about?: unknown }>(l: readonly T[] | undefined) =>
          (l ?? []).flatMap((x) => (typeof x.id === "string" && /^[a-z_]{1,30}$/.test(x.id) && customerText(x.label, 40) ? [{ id: x.id, label: customerText(x.label, 40)!, about: customerText(x.about, 200) ?? "" }] : []));
        return json({
          explainer: ex ? { templates: pick(ex.templates), styles: pick(ex.styles).map((s) => ({ ...s, light: ex.styles.find((x) => x.id === s.id)?.light === true })), languages: EXPLAINER_LANGUAGES } : null,
          camera: cam ? publicCameraPresets(cam) : null,
          vfx: fx ? publicVfxPresets(fx) : null,
        }, 200, { "Cache-Control": "private, max-age=300" }); // prettier-ignore
      } catch (e) {
        return failure(e);
      }
    },

    // ── explainers ──
    async createExplainer(req: Request): Promise<Response> {
      const g = await gate(req, ["explainer"], true);
      if (g instanceof Response) return g;
      const busy = limited("explainer", g.account.id, 10);
      if (busy) return busy;
      const b = await body(req, z.object({
        prompt: text(4000, "Up to 4,000 characters.").min(3, "Describe what the video should explain."),
        template: z.string().regex(/^[a-z_]{1,30}$/).optional(),
        style: z.string().regex(/^[a-z_]{1,30}$/).optional(),
        language: z.enum(EXPLAINER_LANGUAGES.map((l) => l.id) as ["en", "ar"]).optional(),
        aspect: aspect.default("9:16"),
        seconds: z.number().min(10).max(180).optional(),
      }).strict()); // prettier-ignore
      if (b instanceof Response) return b;
      try {
        const r = await d.client.createExplainer(g.account.id, { prompt: b.prompt, template: b.template, style: b.style, language: b.language, aspect: b.aspect, seconds: b.seconds });
        if (!r.id || !timelineOk(r.id)) return err(503, ENGINE_UNAVAILABLE, { code: "engine_unavailable" });
        const scenes = Array.isArray((r.plan as { scenes?: unknown[] })?.scenes) ? (r.plan as { scenes: unknown[] }).scenes.length : null;
        return json({ id: r.id, seconds: r.seconds, scenes, notes: (r.notes ?? []).map((n) => customerText(n, 200)).filter(Boolean) }, 201);
      } catch (e) {
        return failure(e);
      }
    },

    /** The editor's view of a timeline: size, length, picture clips, and its scenes (explainers). */
    async timeline(req: Request, id: string): Promise<Response> {
      const g = await gate(req, MOTION_FEATURES);
      if (g instanceof Response) return g;
      if (!timelineOk(id)) return notFound();
      try {
        const doc = await d.client.timeline(g.account.id, id);
        const scenes = g.enabled.includes("explainer") ? await scenesOf(g.account.id, id) : null;
        return json({ timeline: timelineSummary(id, doc.timeline), scenes: scenes?.scenes ?? [] });
      } catch (e) {
        return failure(e);
      }
    },

    // ── scenes ──
    async listScenes(req: Request, id: string): Promise<Response> {
      const g = await gate(req, ["explainer"]);
      if (g instanceof Response) return g;
      if (!timelineOk(id)) return notFound();
      try {
        return json(await scenesOf(g.account.id, id));
      } catch (e) {
        return failure(e);
      }
    },

    async addScene(req: Request, id: string): Promise<Response> {
      const g = await gate(req, ["explainer"], true);
      if (g instanceof Response) return g;
      if (!timelineOk(id)) return notFound();
      const busy = limited("scene", g.account.id, 60);
      if (busy) return busy;
      const b = await body(req, z.object({
        after: z.number().int().min(0).max(200),
        title: text(90, "Keep the title under 90 characters.").min(1, "Give the scene a title."),
        body: text(200).optional(),
        narration: text(600).optional(),
        seconds: z.number().min(1.5).max(30).optional(),
      }).strict()); // prettier-ignore
      if (b instanceof Response) return b;
      try {
        return json(publicScenes(await d.client.addScene(g.account.id, id, { after: b.after, headline: b.title, body: b.body, narration: b.narration, seconds: b.seconds })), 201);
      } catch (e) {
        return failure(e);
      }
    },

    /** Retitle, change the line under the title, the narration or the length of scene `n`. */
    async changeScene(req: Request, id: string, rawN: string): Promise<Response> {
      const g = await gate(req, ["explainer"], true);
      if (g instanceof Response) return g;
      const n = sceneNumber.safeParse(rawN);
      if (!timelineOk(id) || !n.success) return notFound();
      const busy = limited("scene", g.account.id, 60);
      if (busy) return busy;
      const b = await body(req, z.object({
        title: text(80, "Keep the title under 80 characters.").min(1, "A scene needs a title.").optional(),
        body: text(200).optional(),
        narration: text(600).optional(),
        seconds: z.number().min(1.5).max(30).optional(),
      }).strict()); // prettier-ignore
      if (b instanceof Response) return b;
      if (b.title === undefined && b.body === undefined && b.narration === undefined && b.seconds === undefined) return err(400, "Nothing to change.");
      try {
        const list = await d.client.scenes(g.account.id, id);
        const s = list.scenes.find((x) => x.index === n.data);
        if (!s) return err(404, "That scene isn't there any more. Reload to see the latest scenes.", { code: "scene_not_found" });
        const patch = b.title !== undefined ? retitlePatch(s, b.title) : {};
        if (b.body !== undefined) {
          if (s.template !== "explainer_point") return err(422, "Only point scenes have a line under the title.", { code: "invalid_scene" });
          patch.params = { ...(patch.params ?? {}), body: b.body };
        }
        if (b.narration !== undefined) patch.narration = b.narration;
        if (b.seconds !== undefined) patch.seconds = b.seconds;
        return json(publicScenes(await d.client.patchScene(g.account.id, id, n.data, patch)));
      } catch (e) {
        return failure(e);
      }
    },

    async deleteScene(req: Request, id: string, rawN: string): Promise<Response> {
      const g = await gate(req, ["explainer"], true);
      if (g instanceof Response) return g;
      const n = sceneNumber.safeParse(rawN);
      if (!timelineOk(id) || !n.success) return notFound();
      try {
        return json(publicScenes(await d.client.deleteScene(g.account.id, id, n.data)));
      } catch (e) {
        return failure(e);
      }
    },

    /** `{ direction: "earlier" | "later" }`: scene `n` swaps places with its neighbour (motion.ts swapRefusal). */
    async moveScene(req: Request, id: string, rawN: string): Promise<Response> {
      const g = await gate(req, ["explainer"], true);
      if (g instanceof Response) return g;
      const n = sceneNumber.safeParse(rawN);
      if (!timelineOk(id) || !n.success) return notFound();
      const busy = limited("scene", g.account.id, 60);
      if (busy) return busy;
      const b = await body(req, z.object({ direction: z.enum(["earlier", "later"]) }).strict());
      if (b instanceof Response) return b;
      try {
        const list = await d.client.scenes(g.account.id, id);
        const a = list.scenes.find((x) => x.index === n.data);
        const other = list.scenes.find((x) => x.index === n.data + (b.direction === "earlier" ? -1 : 1));
        const why = swapRefusal(a, other);
        if (why) return err(409, why, { code: "cannot_move" });
        const [pa, pb] = swapPatches(a!, other!);
        await d.client.patchScene(g.account.id, id, a!.index, pa);
        return json(publicScenes(await d.client.patchScene(g.account.id, id, other!.index, pb)));
      } catch (e) {
        return failure(e);
      }
    },

    /** `{ assetId }`: one of the customer's audio assets on the engine, into scene `n`'s voiceover slot. */
    async sceneVoiceover(req: Request, id: string, rawN: string): Promise<Response> {
      const g = await gate(req, ["explainer"], true);
      if (g instanceof Response) return g;
      const n = sceneNumber.safeParse(rawN);
      if (!timelineOk(id) || !n.success) return notFound();
      const b = await body(req, z.object({ assetId: z.string().regex(ASSET_ID, "Pick one of your voiceovers.") }).strict());
      if (b instanceof Response) return b;
      try {
        return json(publicScenes(await d.client.sceneVoiceover(g.account.id, id, n.data, b.assetId)));
      } catch (e) {
        return failure(e);
      }
    },

    /** A chat edit ("make the title bigger", "add a scene about pricing"), through the engine's revise path. */
    async revise(req: Request, id: string): Promise<Response> {
      const g = await gate(req, ["explainer"], true);
      if (g instanceof Response) return g;
      if (!timelineOk(id)) return notFound();
      const busy = limited("revise", g.account.id, 20);
      if (busy) return busy;
      const b = await body(req, z.object({ request: text(2000, "Keep it under 2,000 characters.").min(2, "Say what to change.") }).strict());
      if (b instanceof Response) return b;
      try {
        const r = await d.client.reviseText(g.account.id, id, b.request);
        const scenes = await scenesOf(g.account.id, id);
        return json({ explanation: customerText(r.explanation, 400) ?? "Done.", ...scenes });
      } catch (e) {
        return failure(e);
      }
    },

    async undo(req: Request, id: string): Promise<Response> {
      const g = await gate(req, MOTION_FEATURES, true);
      if (g instanceof Response) return g;
      if (!timelineOk(id)) return notFound();
      try {
        await d.client.undo(g.account.id, id);
        const doc = await d.client.timeline(g.account.id, id);
        const scenes = g.enabled.includes("explainer") ? await scenesOf(g.account.id, id) : null;
        return json({ timeline: timelineSummary(id, doc.timeline), scenes: scenes?.scenes ?? [] });
      } catch (e) {
        return failure(e);
      }
    },

    // ── camera moves and effects on a clip of the timeline ──
    async camera(req: Request, id: string): Promise<Response> {
      const g = await gate(req, ["camera"], true);
      if (g instanceof Response) return g;
      if (!timelineOk(id)) return notFound();
      const busy = limited("camera", g.account.id, 30);
      if (busy) return busy;
      const b = await body(req, z.object({
        itemId: z.string().regex(ITEM_ID, "Pick a clip."),
        preset: z.string().regex(/^[a-z0-9_]{1,40}$/, "Pick a camera move."),
        focusX: z.number().min(0).max(1).optional(),
        focusY: z.number().min(0).max(1).optional(),
        intensity: z.number().gt(0).max(2).optional(),
      }).strict()); // prettier-ignore
      if (b instanceof Response) return b;
      try {
        await d.client.applyCamera(g.account.id, id, b);
        const doc = await d.client.timeline(g.account.id, id);
        return json({ timeline: timelineSummary(id, doc.timeline) });
      } catch (e) {
        return failure(e);
      }
    },

    /** `{ preset, itemId? }`: an effect on one clip, or (no itemId) over the whole video from `start` for `duration`. */
    async vfx(req: Request, id: string): Promise<Response> {
      const g = await gate(req, ["vfx"], true);
      if (g instanceof Response) return g;
      if (!timelineOk(id)) return notFound();
      const busy = limited("vfx", g.account.id, 30);
      if (busy) return busy;
      const b = await body(req, z.object({
        preset: z.string().regex(/^[a-z0-9_]{1,40}$/, "Pick an effect."),
        itemId: z.string().regex(ITEM_ID).optional(),
        start: z.number().min(0).max(86_400).optional(),
        duration: z.number().gt(0).max(86_400).optional(),
      }).strict()); // prettier-ignore
      if (b instanceof Response) return b;
      try {
        await d.client.applyVfx(g.account.id, id, b);
        const doc = await d.client.timeline(g.account.id, id);
        return json({ timeline: timelineSummary(id, doc.timeline) });
      } catch (e) {
        return failure(e);
      }
    },

    // ── stills and sketches ──
    /**
     * A still (PNG, JPEG or WebP, the raw body, up to 4 MB) uploaded to the engine as the customer's own image.
     * Answers `{ assetId }` for animateImage / animateSketch. Nothing is kept in Era's storage.
     */
    async uploadImage(req: Request): Promise<Response> {
      const g = await gate(req, ["camera", "sketch"], true);
      if (g instanceof Response) return g;
      const busy = limited("image", g.account.id, 12);
      if (busy) return busy;
      const type = (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
      const ext = IMAGE_TYPES[type];
      if (!ext) return err(415, "Upload a PNG, JPEG or WebP picture.");
      const declared = Number(req.headers.get("content-length") ?? "0");
      if (declared > MAX_STILL_BYTES) return err(413, "That picture is too large (4 MB at most).");
      const bytes = new Uint8Array(await req.arrayBuffer());
      if (!bytes.byteLength) return err(400, "The picture is empty.");
      if (bytes.byteLength > MAX_STILL_BYTES) return err(413, "That picture is too large (4 MB at most).");
      if (!imageMatches(bytes, ext)) return err(415, "That file isn't the picture type it says it is.");
      try {
        const asset = await d.client.upload(
          g.account.id,
          { name: `still.${ext}`, size: bytes.byteLength, contentType: type, read: async (s, e) => bytes.subarray(s, e) },
          undefined,
          { analyze: false, preview: false },
        );
        const ready = await d.client.waitReady(g.account.id, asset.id, { timeoutMs: 45_000, everyMs: 1_000 });
        return json({ assetId: ready.id }, 201);
      } catch (e) {
        return failure(e);
      }
    },

    /** `{ assetId, preset, seconds?, aspect?, focusX?, focusY? }`: the still as a moving shot on a new timeline. */
    async animateImage(req: Request): Promise<Response> {
      const g = await gate(req, ["camera"], true);
      if (g instanceof Response) return g;
      const busy = limited("animate", g.account.id, 12);
      if (busy) return busy;
      const b = await body(req, z.object({
        assetId: z.string().regex(ASSET_ID, "Upload a picture first."),
        preset: z.string().regex(/^[a-z0-9_]{1,40}$/, "Pick a camera move."),
        seconds: z.number().min(1).max(30).default(5),
        aspect: aspect.optional(),
        focusX: z.number().min(0).max(1).optional(),
        focusY: z.number().min(0).max(1).optional(),
        intensity: z.number().gt(0).max(2).optional(),
      }).strict()); // prettier-ignore
      if (b instanceof Response) return b;
      try {
        const r = await d.client.animateImage(g.account.id, b);
        if (!timelineOk(r.id)) return err(503, ENGINE_UNAVAILABLE, { code: "engine_unavailable" });
        // the engine says when a depth move fell back to a flat one; its wording names internals, so say it plainly
        const flat = typeof r.method === "string" && !/^(matte|heuristic)/.test(r.method);
        return json({ id: r.id, seconds: r.seconds, flat, notes: (r.notes ?? []).map((n) => customerText(n, 200)).filter(Boolean) }, 201);
      } catch (e) {
        return failure(e);
      }
    },

    /** `{ assetId, seconds?, aspect?, ink?, paper? }`: a drawing cleaned up and drawn on, as a video on a new timeline. */
    async animateSketch(req: Request): Promise<Response> {
      const g = await gate(req, ["sketch"], true);
      if (g instanceof Response) return g;
      const busy = limited("sketch", g.account.id, 12);
      if (busy) return busy;
      const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a colour.");
      const b = await body(req, z.object({
        assetId: z.string().regex(ASSET_ID, "Upload or draw a sketch first."),
        seconds: z.number().min(2).max(30).default(6),
        aspect: aspect.optional(),
        ink: hex.optional(),
        paper: hex.optional(),
      }).strict()); // prettier-ignore
      if (b instanceof Response) return b;
      try {
        const r = await d.client.animateSketch(g.account.id, b);
        if (!timelineOk(r.id)) return err(503, ENGINE_UNAVAILABLE, { code: "engine_unavailable" });
        return json({ id: r.id, assetId: r.asset_id, seconds: r.seconds, notes: (r.notes ?? []).map((n) => customerText(n, 200)).filter(Boolean) }, 201);
      } catch (e) {
        return failure(e);
      }
    },

    /** A short-lived link to a picture or video one of the customer's timelines uses (for the editor's preview). */
    async media(req: Request, id: string, assetId: string): Promise<Response> {
      const g = await gate(req, MOTION_FEATURES);
      if (g instanceof Response) return g;
      if (!timelineOk(id) || !ASSET_ID.test(assetId)) return notFound();
      try {
        const r = await d.client.timelineAssetUrl(g.account.id, id, assetId);
        if (!r?.url || !/^https:\/\//.test(r.url)) return notFound();
        return new Response(null, { status: 302, headers: { Location: r.url, ...NO_STORE } });
      } catch (e) {
        return failure(e);
      }
    },

    /**
     * An engine export of a Motion timeline (needs the `export` feature too). Free, like every engine export today;
     * one open export per timeline. The page follows it with /api/epoch/jobs/<id> and downloads it from …/download.
     */
    async exportVideo(req: Request, id: string): Promise<Response> {
      const g = await gate(req, MOTION_FEATURES, true);
      if (g instanceof Response) return g;
      if (!g.enabled.includes("export") || !d.store || !d.gen) return notFound();
      if (!timelineOk(id)) return notFound();
      const busy = limited("export", g.account.id, 6);
      if (busy) return busy;
      try {
        const open = (await d.store.list(g.account.id, { kind: "export" })).find((j) => j.params?.timelineId === id && j.status !== "failed");
        if (open) return json({ job: publicGenJob(await d.gen.refresh(open)) });
        const started = await d.store.start({ userId: g.account.id, kind: "export", credits: 0, params: { timelineId: id, motion: true } });
        if (!started.ok) return refusal(started);
        const out = await d.gen.runExport(started.job, id);
        return json({ job: publicGenJob(out) }, out.status === "failed" ? 422 : 202);
      } catch (e) {
        return failure(e);
      }
    },
  };
}

export type MotionRoutes = ReturnType<typeof createMotionRoutes>;
