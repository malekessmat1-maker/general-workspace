import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { briefSchema, normaliseBrief } from "@/lib/brief";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { notifyOps } from "@/lib/notify";
import { getStorage } from "@/lib/storage";
import { MAX_FILES_PER_PROJECT } from "@/lib/storage/config";

const bodySchema = z.object({
  email: z.email().max(254),
  name: z.string().trim().max(120).optional(),
  title: z.string().trim().min(1).max(140),
  deadline: z.enum(["standard", "flexible"]).default("standard"),
  brief: briefSchema.nullable(),
  files: z
    .array(z.object({ key: z.string().regex(/^uploads\/[\w\-/.]+$/).max(300), name: z.string().max(255), size: z.number().int().positive() }))
    .min(1)
    .max(MAX_FILES_PER_PROJECT),
  notes: z.string().trim().max(2000).optional(),
});

function projectRef(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(6);
  return "ERA-" + Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

/** Submits a project: verifies uploaded files exist, then stores the job record. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "projects", 5);
  if (limited) return limited;

  const storage = getStorage();
  if (!storage) return jsonError(503, "Project submission isn't connected in this environment yet.", { code: "storage_unconfigured" });

  let parsed;
  try {
    parsed = bodySchema.safeParse(await readJson(req, 64_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) {
    return jsonError(400, "Some details need fixing.", { issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) });
  }
  const data = parsed.data;

  for (const file of data.files) {
    const size = await storage.objectSize(file.key);
    if (size === null || size !== file.size) {
      return jsonError(409, `We couldn't find the upload for “${file.name}”. Please upload it again.`);
    }
  }

  const ref = projectRef();
  const record = {
    ref,
    createdAt: new Date().toISOString(),
    status: "received",
    contact: { email: data.email, name: data.name ?? null },
    title: data.title,
    deadline: data.deadline,
    brief: data.brief ? normaliseBrief(data.brief) : null,
    files: data.files,
    notes: data.notes ?? null,
  };
  await storage.putRecord(`projects/${ref}.json`, record);
  await notifyOps(`New project ${ref}: ${data.title}`, JSON.stringify(record, null, 2), ref);

  return NextResponse.json({ ref }, { status: 201 });
}
