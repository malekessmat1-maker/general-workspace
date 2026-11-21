import { z } from "zod";
import { jsonError, readJson, sameOrigin } from "@/lib/http";
import { clipsAccount, clipsError, clipsFailure, clipsJson, clipsService } from "@/lib/clips/server";

type Ctx = { params: Promise<{ id: string }> };

/** The project, a step further along (analysis → picking clips → rendering each). */
export async function GET(_req: Request, { params }: Ctx) {
  const svc = clipsService();
  if (!svc) return clipsError(404, "Clips isn't available here yet.", "not_available");
  const who = await clipsAccount();
  if (who instanceof Response) return who;
  const { id } = await params;
  try {
    const p = await svc.get(who.id, id);
    return p ? clipsJson({ project: p }) : clipsError(404, "No such clip project.");
  } catch (err) {
    return clipsFailure(err);
  }
}

const body = z.object({ action: z.literal("retry"), rank: z.number().int().min(1).max(20) });

/** Retries a clip skipped for lack of credits (after a top-up). */
export async function POST(req: Request, { params }: Ctx) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const svc = clipsService();
  if (!svc) return clipsError(404, "Clips isn't available here yet.", "not_available");
  const who = await clipsAccount();
  if (who instanceof Response) return who;
  const { id } = await params;
  let parsed;
  try {
    parsed = body.safeParse(await readJson(req, 1_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, "Invalid request.");
  try {
    const p = await svc.retry(who.id, id, parsed.data.rank);
    return p ? clipsJson({ project: p }) : clipsError(404, "No such clip project.");
  } catch (err) {
    return clipsFailure(err);
  }
}
