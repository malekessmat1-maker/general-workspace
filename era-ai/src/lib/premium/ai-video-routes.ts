import { z } from "zod";
import { FEATURE_MIN_PLAN, UPGRADE_CODE, planAllows, upgradeMessage, type PlanFeature } from "../plan-features.ts";
import { rateLimit } from "../rate-limit.ts";
import type { EpochFeature } from "../epoch/features.ts";
import { AI_EFFECTS, composeEffectPrompt, composeSketchPrompt, isAiEffect, maxEffectChars, maxSketchChars } from "./ai-video.ts";
import { CONSENT_TEXT, CharacterRefused, checkConsent, checkPeople, imageHasConsent, MAX_REFERENCES, buildCharacter, characterShotPrompt, publicCharacter, type CharacterStore } from "./characters.ts";
import { estimateUsd, modelFor, type PremiumEnv } from "./config.ts";
import { readCapped } from "./image.ts";
import { publicShot, type ShotJobs, type ShotStore } from "./jobs.ts";
import { CONTENT_REFUSED_MESSAGE, moderatePrompt } from "./moderation.ts";
import { refusal, type PremiumAccount, type StoredFile } from "./routes.ts";
import { MAX_SHOT_PROMPT_CHARS, MAX_START_IMAGE_BYTES, SHOT_TIERS, SHOT_TIER_IDS, isShotTier, shotDisplayCredits, type ShotAspect } from "./tiers.ts";

/**
 * /api/premium/ai-video/*: sketch → realistic footage, AI effects and AI characters, on Era's premium AI video (the same
 * provider, spend caps, moderation, credits and shot records as /api/premium/shots).
 *
 * Each needs, besides premium video being on for the customer (PREMIUM_VIDEO_ENABLED, the provider key, admins only
 * while PREMIUM_VIDEO_ADMIN_ONLY), its own off-by-default switch (lib/epoch/features.ts): `sketch_footage`, `ai_effects`,
 * `ai_characters`. Off, every route answers 404 and nothing is read or sent.
 *
 * Credits: a sketch, effect or character shot is an ordinary image-to-video (or text-to-video) premium shot, charged by
 * tiers.ts exactly as one made on /api/premium/shots: the tier's price per second × the length, refunded if it fails.
 * Characters themselves cost nothing to create.
 */

export type AiVideoDeps = {
  env: () => PremiumEnv;
  convex: () => boolean;
  account: () => Promise<PremiumAccount | null>;
  plan: (a: PremiumAccount) => Promise<string | null>;
  /** The Epoch feature switches on for this customer (features.ts; Epoch's health isn't needed for these). */
  features: (a: PremiumAccount) => Promise<readonly EpochFeature[]>;
  store: ShotStore;
  jobs: ShotJobs;
  later: (fn: () => Promise<void>) => void;
  storage: { size: (key: string) => Promise<number | null>; open: (key: string, range: string | null) => Promise<StoredFile | null> } | null;
  /** Where characters and their consents are kept; null until a durable table exists (characters then answer 503). */
  characters: CharacterStore | null;
  newId?: () => string;
  now?: () => string;
  siteUrl?: string;
  rateLimit?: (key: string, max: number, windowMs: number) => { ok: boolean; retryAfter: number };
};

const NO_STORE = { "Cache-Control": "private, no-store" };
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: NO_STORE });
const err = (status: number, message: string, extra: Record<string, unknown> = {}) => json({ error: message, ...extra }, status);
const notFound = () => err(404, "Not found.");

type Tool = "sketch_footage" | "ai_effects" | "ai_characters";

function sameOrigin(req: Request, siteUrl?: string): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(req.url).host || origin === siteUrl;
  } catch {
    return false;
  }
}

/** The customer's own stored still (an upload or a result), nothing climbing out. */
function ownImageKey(key: string, userId: string): boolean {
  if (key.includes("..") || key.length > 400) return false;
  if (!key.startsWith(`uploads/${userId}/`) && !key.startsWith(`results/${userId}/`)) return false;
  return /^[A-Za-z0-9._/-]+\.(jpe?g|png|webp)$/i.test(key);
}

const shotFields = {
  tier: z.enum(["premium", "ultra"]),
  durationS: z.number().int(),
  aspect: z.enum(["9:16", "16:9", "1:1"]).default("9:16"),
  requestId: z.string().regex(/^[A-Za-z0-9_-]{8,80}$/).optional(),
};
const imageKey = z.string().min(1).max(400);
const words = z.string().trim().max(MAX_SHOT_PROMPT_CHARS).default("");

const consentSchema = z.object({
  subject: z.enum(["me", "someone_else"]),
  subjectName: z.string().trim().min(1).max(80),
  adult: z.boolean(),
  agree: z.boolean(),
  attestationKey: imageKey.nullable().optional(),
}).strict(); // prettier-ignore

export function createAiVideoRoutes(d: AiVideoDeps) {
  type Gate = { account: PremiumAccount; env: PremiumEnv; tools: Tool[] };
  const newId = d.newId ?? (() => crypto.randomUUID());
  const now = d.now ?? (() => new Date().toISOString());

  async function gate(req: Request, tool: Tool | null, write = false): Promise<Gate | Response> {
    const env = d.env();
    if (!env.enabled) return notFound();
    if (write && !sameOrigin(req, d.siteUrl)) return err(403, "Cross-site request blocked.");
    const account = await d.account();
    if (!account) return err(401, "Log in first.", { code: "auth_required" });
    if (env.adminOnly && !account.isAdmin) return notFound();
    const on = await d.features(account).catch(() => [] as EpochFeature[]);
    const tools = (["sketch_footage", "ai_effects", "ai_characters"] as const).filter((t) => on.includes(t));
    if (tool ? !tools.includes(tool) : !tools.length) return notFound();
    if (!d.convex()) return err(503, "AI video isn't available right now.", { code: "not_available" });
    return { account, env, tools };
  }

  function limited(bucket: string, userId: string, max: number): Response | null {
    const r = (d.rateLimit ?? rateLimit)(`aivideo-${bucket}:${userId}`, max, 60_000);
    return r.ok ? null : json({ error: "Too many requests. Please wait a moment and try again." }, 429);
  }

  async function planOk(account: PremiumAccount, feature: PlanFeature): Promise<boolean> {
    if (account.isAdmin || account.unlimited) return true;
    return planAllows(await d.plan(account).catch(() => null), feature);
  }

  async function readJson(req: Request, max = 8_000): Promise<unknown | Response> {
    try {
      const text = await req.text();
      if (text.length > max) return err(413, "Request too large.");
      return JSON.parse(text);
    } catch {
      return err(400, "Invalid request body.");
    }
  }

  /** The customer's words through the premium content rules (never Era's own instruction, which is ours). */
  function moderated(userId: string, text: string): Response | null {
    if (!text.trim()) return null;
    const m = moderatePrompt(text);
    if (m.ok) return null;
    if (m.code === "content_refused") console.info(JSON.stringify({ evt: "aivideo_prompt_refused", user: userId, rule: m.rule }));
    return err(422, m.code === "content_refused" ? CONTENT_REFUSED_MESSAGE : "Keep the description shorter.", { code: m.code });
  }

  /** A stored still of the customer's, checked; its bytes when `read`. Ownership only — see `consentedStillOk`
   *  for anything used as a START IMAGE (sketch, effects, character shots), which also needs consent. */
  async function stillOk(g: Gate, key: string, read = false): Promise<Response | Uint8Array | true> {
    if (!d.storage) return err(400, "Pictures can't be used here yet.", { code: "start_image_unsupported" });
    if (!ownImageKey(key, g.account.id)) return err(400, "Pick one of your own uploaded pictures (JPG, PNG or WebP).", { code: "invalid_image" });
    const size = await d.storage.size(key).catch(() => null);
    if (!size || size <= 0) return err(400, "That picture isn't stored any more. Upload it again.", { code: "invalid_image" });
    if (size > MAX_START_IMAGE_BYTES) return err(400, `Pictures can be up to ${MAX_START_IMAGE_BYTES / 1024 / 1024} MB.`, { code: "image_too_large" });
    if (!read) return true;
    const file = await d.storage.open(key, null).catch(() => null);
    const bytes = file ? await readCapped(file.stream as ReadableStream<Uint8Array>, MAX_START_IMAGE_BYTES).catch(() => null) : null;
    return bytes ?? err(400, "That picture couldn't be read. Upload it again.", { code: "invalid_image" });
  }

  // A fresh Response every call: Response bodies are single-use, and this is returned to many callers.
  const consentErr = () => err(422, "This picture needs a saved AI character with recorded consent before it can be animated. Create a character with it first.", { code: "consent_required" });

  /**
   * SECURITY (part-C finding C-1a): ownership of a file is not consent to animate the face in it. Every
   * route that uses a customer-picked `imageKey` as a START IMAGE — sketch, AI effects — must also prove
   * a non-revoked character/consent record was recorded for that exact key (see `imageHasConsent`), not
   * just that the caller owns the upload. `characterShot` is exempt: it only ever uses a key already
   * bound to the character it's called on (checked there via `characterShotPrompt`'s revocation check).
   */
  async function consentedStillOk(g: Gate, key: string, read = false): Promise<Response | Uint8Array | true> {
    const ok = await stillOk(g, key, read);
    if (ok instanceof Response) return ok;
    if (!(await imageHasConsent(d.characters, g.account.id, key))) return consentErr();
    return ok;
  }

  /** Checks tier, length, shape and plan, then charges and starts an ordinary premium shot (submitted after the response). */
  async function startShot(g: Gate, b: { tier: string; durationS: number; aspect: ShotAspect; requestId?: string }, prompt: string, image: string | null): Promise<Response> {
    if (!isShotTier(b.tier)) return err(400, "Pick a quality.");
    const tier = SHOT_TIERS[b.tier];
    if (!tier.durations.includes(b.durationS)) return err(400, `${tier.label} videos are ${tier.durations.join(", ")} seconds long.`);
    if (!(tier.aspects as readonly string[]).includes(b.aspect)) return err(400, `${tier.label} videos come in ${tier.aspects.join(", ")}.`);
    if (!(await planOk(g.account, tier.feature))) return err(403, upgradeMessage(tier.feature), { code: UPGRADE_CODE, feature: tier.feature, plan: FEATURE_MIN_PLAN[tier.feature] });
    if (image && g.env.provider === "epoch") return err(400, "Videos from a picture aren't available right now.", { code: "start_image_unsupported" });
    if (prompt.length > MAX_SHOT_PROMPT_CHARS) return err(400, "Keep the description shorter.", { code: "prompt_too_long" });
    const started = await d.store.start({
      userId: g.account.id, tier: tier.id, model: modelFor(tier.id, Boolean(image), g.env.provider), prompt, imageKey: image, aspect: b.aspect,
      durationS: b.durationS, costUsd: estimateUsd(tier.id, b.durationS, g.env.provider), dailyCapUsd: g.env.dailyUsd, monthlyCapUsd: g.env.monthlyUsd,
      requestId: b.requestId ?? null, preset: null, template: null,
    }); // prettier-ignore
    if (!started.ok) return refusal(started);
    if (!started.duplicate) {
      const shot = started.shot;
      d.later(async () => {
        await d.jobs.submit(shot);
      });
    }
    return json({ shot: { ...publicShot(started.shot), aiGenerated: true } }, started.duplicate ? 200 : 202);
  }

  const refused = (e: unknown) => (e instanceof CharacterRefused ? err(e.status, e.message, { code: e.code, messageAr: e.messageAr }) : null);

  return {
    /** GET: which of the three tools this customer has, the effects, the tiers and prices (as premium shots), the consent text. */
    async availability(req: Request): Promise<Response> {
      const g = await gate(req, null);
      if (g instanceof Response) return g;
      const tiers = await Promise.all(SHOT_TIER_IDS.map(async (id) => {
        const t = SHOT_TIERS[id];
        const allowed = await planOk(g.account, t.feature);
        return { id, label: t.label, hint: t.hint, aspects: t.aspects, allowed, upgrade: allowed ? null : upgradeMessage(t.feature),
                 durations: t.durations.map((seconds) => ({ seconds, credits: g.account.unlimited ? 0 : shotDisplayCredits(id, seconds) })) };
      })); // prettier-ignore
      return json({
        tools: g.tools,
        pictures: Boolean(d.storage) && g.env.provider !== "epoch",
        characters: g.tools.includes("ai_characters") ? (d.characters ? "ready" : "storage_pending") : "off",
        tiers,
        effects: AI_EFFECTS.map((e) => ({ id: e.id, label: e.label, hint: e.hint, maxPromptChars: maxEffectChars(e.id) })),
        maxSketchChars: maxSketchChars(),
        maxReferences: MAX_REFERENCES,
        consent: CONSENT_TEXT,
      });
    },

    /** POST `{ imageKey, prompt?, tier, durationS, aspect }`: the (cleaned) sketch as the first frame of realistic footage. */
    async sketch(req: Request): Promise<Response> {
      const g = await gate(req, "sketch_footage", true);
      if (g instanceof Response) return g;
      const busy = limited("create", g.account.id, 5);
      if (busy) return busy;
      const raw = await readJson(req);
      if (raw instanceof Response) return raw;
      const p = z.object({ ...shotFields, imageKey, prompt: words }).strict().safeParse(raw);
      if (!p.success) return err(400, p.error.issues[0]?.message ?? "Invalid request.");
      const bad = moderated(g.account.id, p.data.prompt);
      if (bad) return bad;
      const ok = await consentedStillOk(g, p.data.imageKey);
      if (ok instanceof Response) return ok;
      return startShot(g, p.data, composeSketchPrompt(p.data.prompt), p.data.imageKey);
    },

    /** POST `{ imageKey, effect, prompt?, tier, durationS, aspect }`: one of Era's effects on a picture (or a frame). */
    async effect(req: Request): Promise<Response> {
      const g = await gate(req, "ai_effects", true);
      if (g instanceof Response) return g;
      const busy = limited("create", g.account.id, 5);
      if (busy) return busy;
      const raw = await readJson(req);
      if (raw instanceof Response) return raw;
      const p = z.object({ ...shotFields, imageKey, effect: z.string().max(40), prompt: words }).strict().safeParse(raw);
      if (!p.success) return err(400, p.error.issues[0]?.message ?? "Invalid request.");
      if (!isAiEffect(p.data.effect)) return err(400, "Pick one of the effects.", { code: "invalid_effect" });
      const bad = moderated(g.account.id, p.data.prompt);
      if (bad) return bad;
      const ok = await consentedStillOk(g, p.data.imageKey);
      if (ok instanceof Response) return ok;
      return startShot(g, p.data, composeEffectPrompt(p.data.effect, p.data.prompt), p.data.imageKey);
    },

    // ── characters ──
    async listCharacters(req: Request): Promise<Response> {
      const g = await gate(req, "ai_characters");
      if (g instanceof Response) return g;
      if (!d.characters) return err(503, "AI characters are coming soon.", { code: "storage_pending" });
      return json({ characters: (await d.characters.list(g.account.id)).map(publicCharacter) });
    },

    /** POST `{ name, description, referenceKeys[], consent?: { subject, subjectName, adult, agree, attestationKey? } }`. */
    async createCharacter(req: Request): Promise<Response> {
      const g = await gate(req, "ai_characters", true);
      if (g instanceof Response) return g;
      if (!d.characters) return err(503, "AI characters are coming soon.", { code: "storage_pending" });
      const busy = limited("character", g.account.id, 10);
      if (busy) return busy;
      const raw = await readJson(req);
      if (raw instanceof Response) return raw;
      const p = z.object({
        name: z.string().max(60), description: z.string().max(600).default(""),
        referenceKeys: z.array(imageKey).max(MAX_REFERENCES).default([]), consent: consentSchema.nullable().optional(),
      }).strict().safeParse(raw); // prettier-ignore
      if (!p.success) return err(400, p.error.issues[0]?.message ?? "Invalid request.");
      const b = p.data;
      try {
        // the people rules first (with their Arabic wording), then the content rules: nothing is read for a refused character
        checkPeople(b.name, b.description, b.consent?.subjectName);
        const bad = moderated(g.account.id, `${b.name}. ${b.description}`);
        if (bad) return bad;
        if (b.referenceKeys.length) checkConsent(b.consent, Boolean(b.consent?.attestationKey));
        const references: { key: string; bytes: Uint8Array }[] = [];
        for (const key of [...new Set(b.referenceKeys)]) {
          const r = await stillOk(g, key, true);
          if (r instanceof Response) return r;
          references.push({ key, bytes: r as Uint8Array });
        }
        let attestation: { key: string; bytes: Uint8Array } | null = null;
        if (references.length && b.consent?.subject === "someone_else" && b.consent.attestationKey) {
          const r = await stillOk(g, b.consent.attestationKey, true);
          if (r instanceof Response) return r;
          attestation = { key: b.consent.attestationKey, bytes: r as Uint8Array };
        }
        const c = await buildCharacter({ userId: g.account.id, name: b.name, description: b.description, references, consent: b.consent ?? null, attestation, newId, now });
        await d.characters.create(c);
        console.info(JSON.stringify({ evt: "ai_character_created", user: g.account.id, character: c.id, kind: c.kind, consent: c.consent?.id ?? null }));
        return json({ character: publicCharacter(c) }, 201);
      } catch (e) {
        return refused(e) ?? err(503, "The character couldn't be saved. Try again in a moment.", { code: "unavailable" });
      }
    },

    /** DELETE: the character is deleted and its consent revoked; no new video can be made with it. */
    async deleteCharacter(req: Request, id: string): Promise<Response> {
      const g = await gate(req, "ai_characters", true);
      if (g instanceof Response) return g;
      if (!d.characters) return err(503, "AI characters are coming soon.", { code: "storage_pending" });
      if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) return notFound();
      const done = await d.characters.revoke(id, g.account.id, now());
      if (!done) return notFound();
      console.info(JSON.stringify({ evt: "ai_character_revoked", user: g.account.id, character: id }));
      return json({ deleted: true, consentRevoked: true });
    },

    /** POST `{ prompt, tier, durationS, aspect }`: a video of the character (its first picture as the start frame). */
    async characterShot(req: Request, id: string): Promise<Response> {
      const g = await gate(req, "ai_characters", true);
      if (g instanceof Response) return g;
      if (!d.characters) return err(503, "AI characters are coming soon.", { code: "storage_pending" });
      if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) return notFound();
      const busy = limited("create", g.account.id, 5);
      if (busy) return busy;
      const raw = await readJson(req);
      if (raw instanceof Response) return raw;
      const p = z.object({ ...shotFields, prompt: z.string().trim().min(1, "Describe the scene.").max(MAX_SHOT_PROMPT_CHARS) }).strict().safeParse(raw);
      if (!p.success) return err(400, p.error.issues[0]?.message ?? "Invalid request.");
      const c = await d.characters.get(id, g.account.id);
      if (!c) return notFound();
      try {
        const prompt = characterShotPrompt(c, p.data.prompt);
        const bad = moderated(g.account.id, p.data.prompt);
        if (bad) return bad;
        const start = c.references[0]?.key ?? null;
        if (start) {
          const ok = await stillOk(g, start);
          if (ok instanceof Response) return ok;
        }
        return startShot(g, p.data, prompt, start);
      } catch (e) {
        return refused(e) ?? err(503, "AI video isn't available right now.", { code: "unavailable" });
      }
    },
  };
}

export type AiVideoRoutes = ReturnType<typeof createAiVideoRoutes>;
