import "server-only";
import { randomBytes } from "node:crypto";
import { after } from "next/server";
import { z } from "zod";
import { maybeAutoRefill } from "@/lib/auto-refill";
import { briefSchema, lookIdSchema, normaliseBrief } from "@/lib/brief";
import { durationsFor, getOutput, outputCredits, type Output } from "@/lib/credits";
import { notifyOps } from "@/lib/notify";
import { getStorage } from "@/lib/storage";
import { MAX_FILES_PER_PROJECT, referencePrefix } from "@/lib/storage/config";
import { serverRpc } from "@/lib/supabase/server";
import type { Resolution } from "@/content/pricing";

const fileSchema = z.object({
  key: z.string().regex(/^uploads\/[\w\-/.]+$/).max(300),
  name: z.string().max(255),
  size: z.number().int().positive(),
  /** Seconds, read from the video's metadata in the browser. */
  duration: z.number().positive().max(4 * 3600).optional(),
});

export const projectInputSchema = z.object({
  mode: z.enum(["edit", "generate"]),
  /** What VIVI makes. Optional for older clients: generate → motion graphics, edit → AI Director. */
  output: z.enum(["motion", "director", "graphic", "cut"]).optional(),
  prompt: z.string().trim().min(3, "Describe what you want in a few words.").max(4000),
  title: z.string().trim().max(140).optional(),
  lookId: lookIdSchema.nullable().optional(),
  aspect: z.enum(["9:16", "16:9", "1:1", "4:5"]).default("9:16"),
  durationSeconds: z.number().int().optional(),
  brief: briefSchema.nullable().optional(),
  /** Export resolution. 4K needs a pack above Starter (checked by the caller against the account). */
  resolution: z.enum(["1080p", "4k"]).default("1080p"),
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

/**
 * Creates a project for a user. Credits are priced here on the server and
 * deducted atomically in the database; callers can't set the price.
 * Shared by the website (/api/projects) and the MCP server (/api/mcp).
 */
export async function createProject(user: { id: string; email?: string | null; maxResolution?: Resolution }, data: ProjectInput): Promise<Result> {
  if (data.resolution === "4k" && user.maxResolution !== "4k") {
    return { ok: false, status: 403, error: "4K export comes with the Scene pack and above. Choose 1080p, or get a larger pack.", code: "resolution_not_included" };
  }
  const output: Output = data.output ?? (data.mode === "edit" ? "director" : "motion");
  if (getOutput(output).mode !== data.mode) return { ok: false, status: 400, error: "That output doesn't match the project type." };
  let duration: number;
  if (data.mode === "edit") {
    if (data.files.length === 0) return { ok: false, status: 400, error: "Attach at least one video to edit.", code: "footage_required" };
    const storage = getStorage();
    if (!storage) return { ok: false, status: 503, error: "Uploads aren't connected in this environment yet." };
    for (const f of data.files) {
      if (!f.key.startsWith(`uploads/${user.id}/`)) return { ok: false, status: 403, error: "One of the files doesn't belong to your account." };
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
  const credits = outputCredits(output, duration, data.brief?.motion.types ?? ["type1"]);

  const ref = projectRef();
  const title = `${getOutput(output).prefix}${data.resolution === "4k" ? " · 4K" : ""} · ${data.title || data.prompt.replace(/\s+/g, " ").slice(0, 70)}`.slice(0, 140);
  // The brief column carries the style brief plus delivery settings for the production team.
  const stored = data.brief ? { ...normaliseBrief(data.brief), delivery: { resolution: data.resolution } } : data.resolution === "4k" ? { delivery: { resolution: data.resolution } } : null;
  let result: { ok: boolean; error?: string; balance?: number | null; required?: number };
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
      p_brief: stored,
      p_files: data.files,
      p_credits: credits,
    });
  } catch (err) {
    console.error("[projects] create failed:", (err as Error).message);
    return { ok: false, status: 500, error: "We couldn't save your project. Please try again." };
  }
  if (!result.ok) {
    return { ok: false, status: 402, error: `This project needs ${result.required} credits and you have ${result.balance}.`, code: "insufficient_credits", balance: result.balance, required: result.required };
  }
  await notifyOps(`New ${getOutput(output).name} project ${ref}`, `${user.email ?? user.id}\n${title}\n\n${data.prompt}\n\n${credits} credits`, ref);
  after(() => maybeAutoRefill(user.id).then(() => undefined));
  return { ok: true, ref, credits, balance: result.balance ?? null };
}
