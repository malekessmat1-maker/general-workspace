import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { EFFORT_TIERS, JOB_FOCUSES, JOB_KINDS, JOB_TYPES } from "@/lib/claude/models";
import { publicJob, refusalResponse } from "@/lib/claude/public";
import { getClaudeService } from "@/lib/claude/server";
import { notInstalled } from "@/lib/claude/supabase-store";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { getStorage } from "@/lib/storage";
import { hasTraversalSegment, ownUploadKey, referencePrefix, resolveVideoType } from "@/lib/storage/config";
import { rowId } from "@/lib/ids";
import { MAX_CLIPS, epochOptionsSchema } from "@/lib/epoch/editing";
import { epochFeaturesFor } from "@/lib/epoch/server";
import { isOwnAttachmentKey, isOwnVoiceoverKey } from "@/lib/studio/media";
import { MAX_BROLL, isOwnBrollKey } from "@/lib/claude/broll";
import { recordStep } from "@/lib/ops/metrics";
import { ensureDefaultChoice } from "@/lib/training/server";

export const maxDuration = 300;

const frameSchema = z.string().max(500_000).refine(
  (s) => /^https:\/\/\S+$/i.test(s) || /^data:image\/(?:jpeg|png|gif|webp);base64,[A-Za-z0-9+/=]+$/i.test(s),
  { message: "Frames must be https URLs or base64 image data URLs." },
);

const attachmentSchema = z.object({
  kind: z.enum(["video", "photo", "sfx", "reference"]),
  key: z.string().max(300).optional(),
  url: z.string().max(600_000).optional(),
  name: z.string().max(255),
  role: z.enum(["use", "reference"]).optional(),
});

/** An uploaded video (from /api/uploads). */
// SECURITY (part-C finding C-2): the regex alone allows a "." or ".." path segment
// (`uploads/me/../victim/x.mp4`), which still matches `/^uploads\/[\w\-/.]+$/`. `ownUploadKey` (used
// below wherever ownership is checked) also rejects it, but refuse it here too, before anything else runs.
const uploadSchema = z.object({
  key: z.string().regex(/^uploads\/[\w\-/.]+$/).max(300).refine((k) => !hasTraversalSegment(k), "Invalid upload key."),
  name: z.string().max(255).optional(),
});

const bodySchema = z
  .object({
    kind: z.enum(JOB_KINDS).default("other"),
    type: z.enum(JOB_TYPES),
    parentJobId: rowId().optional(),
    prompt: z.string().trim().min(1, "Describe the edit.").max(20_000),
    transcript: z.string().max(200_000).optional(),
    frames: z.array(frameSchema).max(24).optional(),
    effort: z.enum(EFFORT_TIERS).optional(),
    brollAllowed: z.boolean().optional(),
    sampleId: z.string().max(120).optional(),
    transitions: z.array(z.string().max(40)).max(10).optional(),
    sfxPack: z.string().max(120).optional(),
    attachments: z.array(attachmentSchema).max(12).optional(),
    allowDowngrade: z.boolean().optional(),
    /** Length of the footage or the video asked for, in seconds: long motion work runs on Opus. */
    durationSeconds: z.number().positive().max(36_000).optional(),
    /** Narrower than the motion style: captions, cuts or a reframe only (runs on Haiku). */
    focus: z.enum(JOB_FOCUSES).optional(),
    /** An uploaded video (from /api/uploads): transcribed in the job's sandbox, then edited. Exports only. */
    media: uploadSchema.optional(),
    /**
     * Several main clips of one shoot (2 to 20, in the order to join them; the first is `media`): edited into one
     * video. Without `media`, the first clip becomes it. Exports only.
     */
    clips: z.array(uploadSchema).min(2).max(MAX_CLIPS, { message: `Up to ${MAX_CLIPS} clips per edit.` }).optional(),
    /** With clips: "mine" keeps their order; "story" (the default) lets VIVI choose the order that tells the story. */
    clipOrder: z.enum(["mine", "story"]).optional(),
    /**
     * The customer's own b-roll (uploaded videos, up to 10): cutaways the plan may use, laid over the edit muted.
     * Goes with an edit of uploaded footage (an export with `media`, or a revision of one).
     */
    broll: z
      .array(uploadSchema.extend({ duration: z.number().positive().max(36_000).optional() }))
      .max(MAX_BROLL, { message: `Up to ${MAX_BROLL} b-roll videos per edit.` })
      .optional(),
    /** A voiceover Era made from the same prompt (/api/generate-voiceover, saved): laid over the edit. Exports only. */
    voiceover: z.object({ key: z.string().max(300), text: z.string().trim().min(1).max(1_200), voice: z.string().max(40).optional() }).optional(),
    /** Era's engine's editing options (style library, music, caption placement, extra takes). Exports only. */
    epoch: epochOptionsSchema.optional(),
    /** How long the browser spent uploading the footage (ms), for the ops timings only. */
    uploadMs: z.number().nonnegative().max(86_400_000).optional(),
  })
  .refine((b) => (b.type === "revision") === Boolean(b.parentJobId), { message: "A revision needs parentJobId (and only a revision takes one)." })
  .refine((b) => !b.media || b.type === "export", { message: "Footage starts an export; revisions reuse its transcript." })
  .refine((b) => !b.clips || b.type === "export", { message: "Clips start an export; revisions reuse its transcript." })
  .refine((b) => !b.clips || !b.media || b.media.key === b.clips[0].key, { message: "The first clip is the main footage." })
  .refine((b) => !b.clips || new Set(b.clips.map((c) => c.key)).size === b.clips.length, { message: "Each clip can only be added once." })
  .refine((b) => !b.broll?.length || b.type !== "export" || Boolean(b.media || b.clips), { message: "B-roll goes with your main footage." })
  .refine((b) => !b.broll || new Set(b.broll.map((c) => c.key)).size === b.broll.length, { message: "Each b-roll video can only be added once." })
  .refine((b) => !b.broll?.some((r) => r.key === b.media?.key || b.clips?.some((c) => c.key === r.key)), { message: "A main clip can't also be b-roll." })
  .refine((b) => !b.voiceover || b.type === "export", { message: "A voiceover goes with a new edit." })
  .refine((b) => !b.epoch?.takes?.length || (b.type === "export" && Boolean(b.media)), { message: "Takes go with the main footage of a new edit." });

/**
 * Starts a Claude job for the signed-in customer. An export with `media` is transcribed first in its
 * own sandbox (faster-whisper); it answers 200 with the job running and `transcribing: true`. Credits, the five-exports-a-day limit and the
 * spend governor are all checked in the database before anything is sent to Claude.
 *   200 finished (or failed and refunded) · 202 queued (low-balance mode) · 402 not enough credits
 *   429 today's export limit · 503 high demand, or Claude is off
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "claude-jobs", 10);
  if (limited) return limited;
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const service = getClaudeService();
  if (!service) return jsonError(503, "Editing with VIVI isn't available right now.", { code: "off" });
  let parsed;
  try {
    parsed = bodySchema.safeParse(await readJson(req, 2_500_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, parsed.error.issues.map((i) => i.message).join("; "));
  const b = parsed.data;
  if (b.clips) b.media ??= b.clips[0];
  // Every main clip must be one of the customer's own uploaded videos (the first is checked as `media` below).
  for (const c of b.clips?.slice(1) ?? []) {
    if (!ownUploadKey(c.key, account.id) || c.key.startsWith(referencePrefix(account.id))) return jsonError(403, "One of the clips doesn't belong to your account.");
    if (!resolveVideoType(c.key, "")) return jsonError(415, "Clips must be videos: MP4, MOV, WebM or MKV.");
    const storage = getStorage();
    if (!storage || (await storage.objectSize(c.key)) === null) return jsonError(409, "We couldn't find one of the clips. Please upload it again.");
  }
  // B-roll: the customer's own uploaded videos, each still stored.
  for (const r of b.broll ?? []) {
    if (!isOwnBrollKey(r.key, account.id) || r.key.startsWith(referencePrefix(account.id))) return jsonError(403, "One of the b-roll videos doesn't belong to your account.");
    if (!resolveVideoType(r.key, "")) return jsonError(415, "B-roll must be videos: MP4, MOV, WebM or MKV.");
    const storage = getStorage();
    if (!storage || (await storage.objectSize(r.key)) === null) return jsonError(409, "We couldn't find one of the b-roll videos. Please upload it again.");
  }
  if (b.media) {
    if (!ownUploadKey(b.media.key, account.id) || b.media.key.startsWith(referencePrefix(account.id))) {
      return jsonError(403, "That footage doesn't belong to your account.");
    }
    if (!resolveVideoType(b.media.key, "")) return jsonError(415, "Attach a video: MP4, MOV, WebM or MKV.");
    const storage = getStorage();
    if (!storage || (await storage.objectSize(b.media.key)) === null) return jsonError(409, "We couldn't find that upload. Please upload it again.");
  }
  if (b.epoch) {
    // Only with Era's engine's editing on for this customer (without Epoch configured: [] at once, nothing asked).
    const features = await epochFeaturesFor(account).catch(() => [] as string[]);
    if (b.type !== "export" || !features.includes("editing")) {
      delete b.epoch;
    } else if (b.epoch.takes?.length) {
      const storage = getStorage();
      for (const t of b.epoch.takes) {
        if (!ownUploadKey(t.key, account.id) || t.key.startsWith(referencePrefix(account.id))) return jsonError(403, "One of the takes doesn't belong to your account.");
        if (!resolveVideoType(t.key, "")) return jsonError(415, "Takes must be videos: MP4, MOV, WebM or MKV.");
        if (!storage || (await storage.objectSize(t.key)) === null) return jsonError(409, "We couldn't find one of the takes. Please upload it again.");
      }
    }
  }
  // Attachments and the voiceover may only point at the customer's own files (uploads, AI clips, voiceovers).
  if (b.attachments?.some((a) => a.key && !isOwnAttachmentKey(a.key, account.id))) return jsonError(403, "One of the attached files doesn't belong to your account.");
  if (b.voiceover && !isOwnVoiceoverKey(b.voiceover.key, account.id)) return jsonError(403, "That voiceover doesn't belong to your account.");
  const { uploadMs, ...request } = b;
  try {
    // "Help improve Era's editor" starts on outside the EU/EEA, the UK and Switzerland (a choice made is never changed).
    ensureDefaultChoice(account.id, req.headers.get("cf-ipcountry"));
    const result = await service.submit({ userId: account.id, ...request });
    if (result.ok && uploadMs !== undefined && b.media) {
      await recordStep({ step: "upload", job: result.job.id, ms: uploadMs, ok: true, clips: b.clips?.length ?? 1 });
    }
    if (!result.ok) {
      const { status, message } = refusalResponse(result);
      return jsonError(status, message, { code: result.code });
    }
    return NextResponse.json({ job: publicJob(result.job) }, { status: result.job.status === "queued" ? 202 : 200 });
  } catch (err) {
    if (notInstalled(err)) return jsonError(503, "Editing with VIVI isn't set up yet.", { code: "not_installed" });
    console.error("[claude/jobs] failed:", (err as Error).message);
    return jsonError(500, "Something went wrong. You haven't been charged for anything that didn't run.");
  }
}
