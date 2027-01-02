import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { publicJob, refusalResponse } from "@/lib/claude/public";
import { getClaudeService } from "@/lib/claude/server";
import { notInstalled } from "@/lib/claude/supabase-store";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { getStorage } from "@/lib/storage";
import { referencePrefix, resolveVideoType } from "@/lib/storage/config";
import { bodySchema } from "@/lib/claude/job-body";
import { epochFeaturesFor } from "@/lib/epoch/server";
import { isOwnAttachmentKey, isOwnVoiceoverKey } from "@/lib/studio/media";
import { isOwnBrollKey } from "@/lib/claude/broll";
import { recordStep } from "@/lib/ops/metrics";
import { ensureDefaultChoice } from "@/lib/training/server";
import { isOwnReferenceKey } from "@/lib/claude/reference";
import { activeDnaFor } from "@/lib/dna-active";
import { promptForJob } from "@/lib/epoch/dna-map";
import { rewriteFor } from "@/lib/rewrite/rewrite";

export const maxDuration = 300;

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
  // The account's DNA, applied on the server to every edit (PUT /api/dna/active); the browser sends none.
  const dna = await activeDnaFor(account.id).catch(() => null);
  // "No more prompting": footage and no words, with a DNA on, is a full edit in the DNA's style.
  const prompt = promptForJob(b.prompt, dna, b.type === "export" && Boolean(b.media || b.clips));
  if (prompt === null) return jsonError(400, "Describe the edit.");
  b.prompt = prompt;
  if (b.clips) b.media ??= b.clips[0];
  // Every main clip must be one of the customer's own uploaded videos (the first is checked as `media` below).
  for (const c of b.clips?.slice(1) ?? []) {
    if (!c.key.startsWith(`uploads/${account.id}/`) || c.key.startsWith(referencePrefix(account.id))) return jsonError(403, "One of the clips doesn't belong to your account.");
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
    if (!b.media.key.startsWith(`uploads/${account.id}/`) || b.media.key.startsWith(referencePrefix(account.id))) {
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
        if (!t.key.startsWith(`uploads/${account.id}/`) || t.key.startsWith(referencePrefix(account.id))) return jsonError(403, "One of the takes doesn't belong to your account.");
        if (!resolveVideoType(t.key, "")) return jsonError(415, "Takes must be videos: MP4, MOV, WebM or MKV.");
        if (!storage || (await storage.objectSize(t.key)) === null) return jsonError(409, "We couldn't find one of the takes. Please upload it again.");
      }
    }
  }
  // Attachments and the voiceover may only point at the customer's own files (uploads, AI clips, voiceovers).
  if (b.attachments?.some((a) => a.key && !isOwnAttachmentKey(a.key, account.id))) return jsonError(403, "One of the attached files doesn't belong to your account.");
  if (b.voiceover && !isOwnVoiceoverKey(b.voiceover.key, account.id)) return jsonError(403, "That voiceover doesn't belong to your account.");
  if (b.reference) {
    if (!isOwnReferenceKey(b.reference.key, account.id)) return jsonError(403, "That reference video doesn't belong to your account.");
    if (!resolveVideoType(b.reference.key, "")) return jsonError(415, "Reference videos must be MP4, MOV, WebM or MKV.");
    const storage = getStorage();
    if (!storage || (await storage.objectSize(b.reference.key)) === null) return jsonError(409, "We couldn't find the reference video. Please add it again.");
  }
  const { uploadMs, ...request } = b;
  try {
    // "Help improve Era's editor" starts on outside the EU/EEA, the UK and Switzerland (a choice made is never changed).
    ensureDefaultChoice(account.id, req.headers.get("cf-ipcountry"));
    const result = await service.submit({ userId: account.id, ...request, dna, rewrite: rewriteFor(account) });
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
