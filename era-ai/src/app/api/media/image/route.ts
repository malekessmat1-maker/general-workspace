import { getAccount } from "@/lib/account";
import { limit } from "@/lib/http";
import { proxyImage } from "@/lib/media/proxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/media/image?p=<prompt>&w=<px>&h=<px>: an AI image, fetched by Era's server so the browser only ever sees
 * Era's own address (lib/media/proxy.ts: allowlisted upstream, built from the prompt, size and time limits, never a
 * caller-supplied URL). Signed-in customers only, rate limited per address.
 */
export async function GET(req: Request) {
  const limited = limit(req, "media-image", 60);
  if (limited) return limited;
  const account = await getAccount().catch(() => null);
  if (!account) return Response.json({ error: "Sign in first." }, { status: 401 });
  return proxyImage(req.url);
}
