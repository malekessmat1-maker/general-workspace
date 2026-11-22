import { z } from "zod";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { clipsAccount, clipsError, clipsFailure, clipsJson, clipsService } from "@/lib/clips/server";

const body = z.object({
  key: z.string().min(1).max(500),
  name: z.string().min(1).max(255),
  count: z.number().int().min(1).max(20).optional(),
  seconds: z.number().int().min(15).max(90).optional(),
  aspect: z.enum(["9:16", "1:1", "4:5", "16:9"]).optional(),
  style: z.string().max(60).optional(),
  focus: z.string().max(500).optional(),
  music: z.boolean().optional(),
  stockBroll: z.boolean().optional(),
});

/** Your clip projects, newest first. */
export async function GET() {
  const svc = clipsService();
  if (!svc) return clipsError(404, "Clips isn't available here yet.", "not_available");
  const who = await clipsAccount();
  if (who instanceof Response) return who;
  try {
    return clipsJson({ projects: await svc.list(who.id) });
  } catch (err) {
    return clipsFailure(err);
  }
}

/** Starts a clip project from an uploaded long video. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "clips", 10);
  if (limited) return limited;
  const svc = clipsService();
  if (!svc) return clipsError(404, "Clips isn't available here yet.", "not_available");
  const who = await clipsAccount();
  if (who instanceof Response) return who;
  let parsed;
  try {
    parsed = body.safeParse(await readJson(req, 4_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, "Invalid clip settings.");
  try {
    return clipsJson({ project: await svc.create(who.id, parsed.data) }, 201);
  } catch (err) {
    return clipsFailure(err);
  }
}
