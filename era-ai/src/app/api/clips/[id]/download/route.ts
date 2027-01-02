import { clipsAccount, clipsError, clipsService } from "@/lib/clips/server";

type Ctx = { params: Promise<{ id: string }> };

/** Redirects to a fresh link to the rendered clip (?rank=n). */
export async function GET(req: Request, { params }: Ctx) {
  const svc = clipsService();
  if (!svc) return clipsError(404, "Clips isn't available here yet.", "not_available");
  const who = await clipsAccount();
  if (who instanceof Response) return who;
  const { id } = await params;
  const rank = Number(new URL(req.url).searchParams.get("rank"));
  if (!Number.isInteger(rank) || rank < 1 || rank > 20) return clipsError(400, "Which clip?");
  const url = await svc.downloadUrl(who.id, id, rank).catch(() => null);
  if (!url) return clipsError(404, "That clip isn't ready.");
  return Response.redirect(url, 302);
}
