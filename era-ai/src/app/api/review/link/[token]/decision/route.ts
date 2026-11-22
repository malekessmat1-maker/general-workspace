import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { onConvex } from "@/lib/backend";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { currentUser, serverRpc } from "@/lib/supabase/server";
import { notifyReview, openForReviewer, reviewUrl } from "@/lib/review/server";

/** Approve, request changes, or reopen. The owner gets an email. */
export async function POST(req: Request, ctx: RouteContext<"/api/review/link/[token]/decision">) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "review-decide", 10);
  if (limited) return limited;
  if (!onConvex()) return jsonError(404, "Not found.");
  const { token } = await ctx.params;
  const viewer = await currentUser().catch(() => null);
  const r = await openForReviewer(token, await cookies(), viewer?.id ?? null);
  if (!r) return jsonError(404, "This review link isn't available.", { code: "gone" });
  if (!r.unlocked) return jsonError(401, "Enter the password first.", { code: "locked" });
  let parsed;
  try {
    parsed = z.object({ decision: z.enum(["approved", "changes", "open"]), name: z.string().trim().max(80).default(""), note: z.string().trim().max(1000).nullable().optional() })
      .safeParse(await readJson(req, 2_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, "Choose approve or request changes.");
  if (!parsed.data.name && !r.link.viewer) return jsonError(400, "Add your name so the team knows who decided.");
  try {
    const d = await serverRpc<{ decision: string; by: string; title: string; owner_email: string | null }>("server_review_decide", {
      p_token_hash: r.hash, p_decision: parsed.data.decision, p_by: parsed.data.name, p_note: parsed.data.note ?? null, p_user_id: viewer?.id ?? null,
    });
    if (d.owner_email) await notifyReview("decision", d.owner_email, { title: d.title, who: d.by, text: d.decision, url: reviewUrl(token) });
    return NextResponse.json({ decision: d.decision, by: d.by });
  } catch (err) {
    console.error("[review] decision failed:", (err as Error).message);
    return jsonError(400, "That didn't save. Please try again.");
  }
}
