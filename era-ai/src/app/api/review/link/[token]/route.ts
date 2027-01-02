import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { onConvex } from "@/lib/backend";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { serverRpc, currentUser } from "@/lib/supabase/server";
import { openForReviewer, publicLink, reviewSecret } from "@/lib/review/server";
import { GRANT_HOURS, grantCookie, grantFor, passwordMatches } from "@/lib/review/tokens";

type Ctx = RouteContext<"/api/review/link/[token]">;
const gone = () => jsonError(404, "This review link isn't available. It may have expired or been turned off.", { code: "gone" });

/** A review link for whoever holds it: the video's versions and status, or `locked` when it needs the password. */
export async function GET(req: Request, ctx: Ctx) {
  if (!onConvex()) return gone();
  const limited = limit(req, "review-open", 60);
  if (limited) return limited;
  const { token } = await ctx.params;
  const viewer = await currentUser().catch(() => null);
  const r = await openForReviewer(token, await cookies(), viewer?.id ?? null);
  if (!r) return gone();
  if (!r.unlocked) return NextResponse.json({ locked: true, title: r.link.title }, { headers: { "Cache-Control": "private, no-store" } });
  return NextResponse.json({ locked: false, link: publicLink(r.link, token) }, { headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" } });
}

/** Unlocks a password-protected link for this browser (12 hours). Ten wrong tries lock it for 15 minutes. */
export async function POST(req: Request, ctx: Ctx) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "review-unlock", 10);
  if (limited) return limited;
  if (!onConvex()) return gone();
  const { token } = await ctx.params;
  let parsed;
  try {
    parsed = z.object({ password: z.string().min(1).max(200) }).safeParse(await readJson(req, 1_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, "Enter the password.");
  const r = await openForReviewer(token, await cookies(), null);
  if (!r) return gone();
  if (!r.link.password_hash || !r.link.password_salt) return NextResponse.json({ ok: true });
  if (r.link.locked) return jsonError(429, "Too many wrong passwords. Try again in 15 minutes.", { code: "locked" });
  if (!(await passwordMatches(parsed.data.password, r.link.password_salt, r.link.password_hash))) {
    await serverRpc("server_review_password_failed", { p_token_hash: r.hash }).catch(() => undefined);
    return jsonError(401, "That password isn't right.", { code: "wrong_password" });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(grantCookie(r.hash), await grantFor(reviewSecret(), r.hash, r.link.password_hash), {
    httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: GRANT_HOURS * 3600,
  });
  return res;
}
