import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { looks } from "@/content/looks";
import { briefSchema, normaliseBrief } from "@/lib/brief";
import { GENERATE_DURATIONS, editCredits, generateCredits } from "@/lib/credits";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { notifyOps } from "@/lib/notify";
import { getStorage } from "@/lib/storage";
import { MAX_FILES_PER_PROJECT } from "@/lib/storage/config";
import { currentUser, serverRpc } from "@/lib/supabase/server";

const lookIds = looks.map((l) => l.id) as [string, ...string[]];

const fileSchema = z.object({
  key: z.string().regex(/^uploads\/[\w\-/.]+$/).max(300),
  name: z.string().max(255),
  size: z.number().int().positive(),
  /** Seconds, read from the video's metadata in the browser. */
  duration: z.number().positive().max(4 * 3600).optional(),
});

const bodySchema = z.object({
  mode: z.enum(["edit", "generate"]),
  prompt: z.string().trim().min(3, "Describe what you want in a few words.").max(4000),
  title: z.string().trim().max(140).optional(),
  lookId: z.enum(lookIds).nullable().optional(),
  aspect: z.enum(["9:16", "16:9", "1:1", "4:5"]).default("9:16"),
  durationSeconds: z.number().int().optional(),
  brief: briefSchema.nullable().optional(),
  files: z.array(fileSchema).max(MAX_FILES_PER_PROJECT).default([]),
});

function projectRef(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return "ERA-" + Array.from(randomBytes(6), (b) => alphabet[b % alphabet.length]).join("");
}

/** Rough duration from file size when the browser couldn't read metadata (assumes ~8 Mbit/s). */
const estimateSeconds = (bytes: number) => Math.max(5, Math.round((bytes * 8) / 8_000_000));

/**
 * Creates a project for the signed-in user. Credits are priced here on the
 * server and deducted atomically in the database; clients can't set the price.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "projects", 8);
  if (limited) return limited;

  const user = await currentUser();
  if (!user) return jsonError(401, "Log in to create a project.", { code: "auth_required" });

  let parsed;
  try {
    parsed = bodySchema.safeParse(await readJson(req, 64_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Some details need fixing.");
  const data = parsed.data;

  let duration: number;
  let credits: number;
  if (data.mode === "edit") {
    if (data.files.length === 0) return jsonError(400, "Attach at least one video to edit.", { code: "footage_required" });
    const storage = getStorage();
    if (!storage) return jsonError(503, "Uploads aren't connected in this environment yet.");
    for (const f of data.files) {
      if (!f.key.startsWith(`uploads/${user.id}/`)) return jsonError(403, "One of the files doesn't belong to your account.");
      const size = await storage.objectSize(f.key);
      if (size === null || size !== f.size) return jsonError(409, `We couldn't find the upload for “${f.name}”. Please upload it again.`);
    }
    duration = Math.round(data.files.reduce((n, f) => n + (f.duration ?? estimateSeconds(f.size)), 0));
    credits = editCredits(duration, data.brief?.motion.type ?? "type1");
  } else {
    if (data.files.length) return jsonError(400, "Generated videos don't use footage — switch to “Edit my footage” to upload.");
    const requested = data.durationSeconds ?? 30;
    if (!(GENERATE_DURATIONS as readonly number[]).includes(requested)) return jsonError(400, "Choose a supported length.");
    duration = requested;
    credits = generateCredits(duration);
  }

  const ref = projectRef();
  const title = data.title || data.prompt.replace(/\s+/g, " ").slice(0, 70);
  let result: { ok: boolean; error?: string; balance?: number | null; required?: number };
  try {
    result = await serverRpc("server_create_project", {
      p_user_id: user.id,
      p_ref: ref,
      p_mode: data.mode,
      p_title: title,
      p_prompt: data.prompt,
      p_look_id: data.lookId ?? null,
      p_aspect: data.aspect,
      p_duration: Math.max(1, duration),
      p_brief: data.brief ? normaliseBrief(data.brief) : null,
      p_files: data.files,
      p_credits: credits,
    });
  } catch (err) {
    console.error("[projects] create failed:", (err as Error).message);
    return jsonError(500, "We couldn't save your project. Please try again.");
  }

  if (!result.ok) {
    return jsonError(402, `This project needs ${result.required} credits and you have ${result.balance}.`, {
      code: "insufficient_credits",
      balance: result.balance,
      required: result.required,
    });
  }

  await notifyOps(`New ${data.mode} project ${ref}`, `${user.email}\n${title}\n\n${data.prompt}\n\n${credits} credits`, ref);
  return NextResponse.json({ ref, credits, balance: result.balance }, { status: 201 });
}

/** Price preview for the composer (same maths the POST uses). */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const mode = url.searchParams.get("mode");
  const seconds = Number(url.searchParams.get("seconds") ?? 0);
  const type = (url.searchParams.get("type") ?? "type1") as "type1" | "type2" | "type3";
  if (!Number.isFinite(seconds) || seconds <= 0) return jsonError(400, "seconds required");
  const credits = mode === "generate" ? generateCredits(seconds) : editCredits(seconds, ["type1", "type2", "type3"].includes(type) ? type : "type1");
  return NextResponse.json({ credits });
}
