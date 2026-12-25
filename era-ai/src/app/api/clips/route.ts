import { z } from "zod";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { clipsAccount, clipsError, clipsFailure, clipsJson, clipsService } from "@/lib/clips/server";

const counts = z.array(z.number().min(0).max(100_000)).max(36_000);
const body = z.object({
  /** An upload under uploads/<user>/ … */
  key: z.string().max(500).default(""),
  /** … or the creator's own direct https link to the video file. */
  url: z.string().url().max(2000).optional(),
  name: z.string().min(1).max(255),
  count: z.number().int().min(1).max(20).optional(),
  seconds: z.number().int().min(15).max(90).optional(),
  aspect: z.enum(["9:16", "1:1", "4:5", "16:9"]).optional(),
  style: z.string().max(60).optional(),
  focus: z.string().max(500).optional(),
  music: z.boolean().optional(),
  stockBroll: z.boolean().optional(),
  layout: z.enum(["auto", "speaker", "split", "stream"]).optional(),
  /** A stream's chat replay, counted per second in the browser (lib/clips/chat.ts). */
  chat: z.object({ perSecond: counts, hypePerSecond: counts }).optional(),
}).refine((b) => !!b.key || !!b.url, { message: "An upload or a link is needed." });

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
    parsed = body.safeParse(await readJson(req, 1_200_000)); // a 10-hour chat replay's counts: a few hundred KB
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
