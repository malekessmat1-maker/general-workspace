import "server-only";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { looks, resolveLookId } from "@/content/looks";
import { briefForSubmit, briefSchema } from "@/lib/brief";
import { creditsLabel, displayCredits, formatDisplayCredits } from "@/lib/claude/credits";
import { OUTPUT_IDS, durationsFor, getOutput, outputCreditsTenths, type Output } from "@/lib/credits";
import { defaultRetention, retentionSchema, retentionSummary } from "@/lib/retention";
import { notifyOps } from "@/lib/notify";
import { getStorage } from "@/lib/storage";
import { MAX_FILES_PER_PROJECT, hasTraversalSegment, ownUploadKey, referencePrefix } from "@/lib/storage/config";
import { serverRpc } from "@/lib/supabase/server";
import { PAYMENT_PAST_DUE_MESSAGE } from "@/lib/claude/public";

const lookIds = looks.map((l) => l.id) as [string, ...string[]];

// SECURITY (part-C finding C-2): the regex alone allows a "." or ".." path segment; refuse it here too.
const fileSchema = z.object({
  key: z.string().regex(/^uploads\/[\w\-/.]+$/).max(300).refine((k) => !hasTraversalSegment(k), "Invalid upload key."),
  name: z.string().max(255),
  size: z.number().int().positive(),
  /** Seconds, read from the video's metadata in the browser. */
  duration: z.number().positive().max(4 * 3600).optional(),
});

export const projectInputSchema = z.object({
  mode: z.enum(["edit", "generate"]),
  /** What VIVI makes. Optional for older clients: generate → motion graphics, edit → AI Director. */
  output: z.enum(OUTPUT_IDS).optional(),
  prompt: z.string().trim().min(3, "Describe what you want in a few words.").max(4000),
  title: z.string().trim().max(140).optional(),
  lookId: z.preprocess(resolveLookId, z.enum(lookIds).nullable().optional()),
  aspect: z.enum(["9:16", "16:9", "1:1", "4:5"]).default("9:16"),
  durationSeconds: z.number().int().optional(),
  brief: briefSchema.nullable().optional(),
  /** Retention editing plan; only used (and defaulted) for the "retention" output. */
  retention: retentionSchema.optional(),
  files: z.array(fileSchema).max(MAX_FILES_PER_PROJECT).default([]),
});

function projectRef(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return "ERA-" + Array.from(randomBytes(6), (b) => alphabet[b % alphabet.length]).join("");
}

/** Rough duration from file size when the browser couldn't read metadata (assumes ~8 Mbit/s). */
const estimateSeconds = (bytes: number) => Math.max(5, Math.round((bytes * 8) / 8_000_000));

export type ProjectInput = z.infer<typeof projectInputSchema>;

type Result = { ok: true; ref: string; credits: number; balance: number | null } | { ok: false; status: number; error: string; code?: string; balance?: number | null; required?: number };
/** Credits in Result are whole or tenths (1, 1.5), from the same balance as VIVI jobs. */

/**
 * Creates a project for a user. Credits are priced here on the server (1 a video, 1.5 for hybrid,
 * full motion and motion graphics) and taken from the Claude wallet atomically in the database;
 * callers can't set the price.
 * Shared by the website (/api/projects) and the MCP server (/api/mcp).
 */
export async function createProject(user: { id: string; email?: string | null }, data: ProjectInput): Promise<Result> {
  const output: Output = data.output ?? (data.mode === "edit" ? "director" : "motion");
  if (getOutput(output).mode !== data.mode) return { ok: false, status: 400, error: "That output doesn't match the project type." };
  let duration: number;
  if (data.mode === "edit") {
    if (data.files.length === 0) return { ok: false, status: 400, error: "Attach at least one video to edit.", code: "footage_required" };
    const storage = getStorage();
    if (!storage) return { ok: false, status: 503, error: "Uploads aren't connected in this environment yet." };
    for (const f of data.files) {
      if (!ownUploadKey(f.key, user.id)) return { ok: false, status: 403, error: "One of the files doesn't belong to your account." };
      if (f.key.startsWith(referencePrefix(user.id))) return { ok: false, status: 400, error: `“${f.name}” is an image, not footage.` };
      const size = await storage.objectSize(f.key);
      if (size === null || size !== f.size) return { ok: false, status: 409, error: `We couldn't find the upload for “${f.name}”. Please upload it again.` };
    }
    duration = Math.round(data.files.reduce((n, f) => n + (f.duration ?? estimateSeconds(f.size)), 0));
  } else {
    if (data.files.length) return { ok: false, status: 400, error: "Generated videos don't use footage — switch to “AI Director” or “Just edit my video” to upload." };
    const allowed = durationsFor(output);
    const requested = data.durationSeconds ?? allowed[0];
    if (!allowed.includes(requested)) return { ok: false, status: 400, error: `Choose a supported length: ${allowed.join(", ")} seconds.` };
    duration = requested;
  }
  const tenths = outputCreditsTenths(output, data.brief?.motion.types ?? "type1");
  // The retention plan travels with the brief (stored as JSON), so the editors see it next to the style choices.
  const retention = output === "retention" ? (data.retention ?? defaultRetention) : null;
  const brief = data.brief ? briefForSubmit(data.brief) : null;
  const storedBrief = retention ? { ...(brief ?? {}), retention } : brief;

  const ref = projectRef();
  const title = `${getOutput(output).prefix} · ${data.title || data.prompt.replace(/\s+/g, " ").slice(0, 70)}`.slice(0, 140);
  let result: { ok: boolean; error?: string; balance_tenths?: number | null; required_tenths?: number; charged_tenths?: number };
  try {
    result = await serverRpc("server_create_project", {
      p_user_id: user.id,
      p_ref: ref,
      p_mode: data.mode,
      p_title: title,
      p_prompt: data.prompt,
      p_look_id: data.lookId ?? data.brief?.lookId ?? null,
      p_aspect: data.aspect,
      p_duration: Math.max(1, duration),
      p_brief: storedBrief,
      p_files: data.files,
      p_credits: tenths,
    });
  } catch (err) {
    console.error("[projects] create failed:", (err as Error).message);
    return { ok: false, status: 500, error: "We couldn't save your project. Please try again." };
  }
  if (!result.ok && result.error === "payment_past_due") {
    return { ok: false, status: 402, error: PAYMENT_PAST_DUE_MESSAGE, code: "payment_past_due" };
  }
  if (!result.ok) {
    const need = result.required_tenths ?? tenths;
    const have = result.balance_tenths ?? 0;
    return { ok: false, status: 402, error: `This project needs ${creditsLabel(need)} and you have ${formatDisplayCredits(have)}.`, code: "insufficient_credits", balance: displayCredits(have), required: displayCredits(need) };
  }
  await notifyOps(`New ${getOutput(output).name} project ${ref}`, `${user.email ?? user.id}\n${title}\n\n${data.prompt}${retention ? `\n\n${retentionSummary(retention)}` : ""}\n\n${creditsLabel(result.charged_tenths ?? tenths)}`, ref);
  // Display credits (lib/claude/credits.ts): this is the web app's own route, so it answers in what the customer sees.
  return { ok: true, ref, credits: displayCredits(result.charged_tenths ?? tenths), balance: result.balance_tenths == null ? null : displayCredits(result.balance_tenths) };
}
