import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { onConvex } from "@/lib/backend";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { rowId } from "@/lib/ids";
import { serverRpc } from "@/lib/supabase/server";
import { removeVideos, reviewCopy, reviewSecret, shareUrl, type ReviewSummary } from "@/lib/review/server";
import { hashPassword, newLink, randomId } from "@/lib/review/tokens";

export const maxDuration = 120;

const unavailable = () => jsonError(503, "Review links aren't available yet.", { code: "off" });

/** The signed-in customer's review links (their own and their team's), each with its share URL. */
export async function GET() {
  if (!onConvex()) return unavailable();
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  try {
    const rows = await serverRpc<(ReviewSummary & { token_nonce: string; mine: boolean; comments: number; open_comments: number })[]>("server_review_list", { p_user_id: account.id });
    const links = await Promise.all(rows.map(async ({ token_nonce, ...r }) => ({ ...r, url: await shareUrl(token_nonce) })));
    return NextResponse.json({ links }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    console.error("[review] list failed:", (err as Error).message);
    return jsonError(503, "Review links can't be read right now.");
  }
}

const createSchema = z.object({
  renderId: rowId(),
  title: z.string().trim().max(120).default(""),
  password: z.string().min(4).max(200).nullable().optional(),
  expiresInDays: z.number().int().min(1).max(365).nullable().optional(),
  allowDownload: z.boolean().default(false),
  /** Share it with the customer's current team (they must be its owner or an editor). */
  workspaceId: z.string().max(64).nullable().optional(),
});

/** Shares a finished render for review: a durable copy of the video, a link that needs no login, optional password and expiry. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "review-create", 10);
  if (limited) return limited;
  if (!onConvex()) return unavailable();
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  let parsed;
  try {
    parsed = createSchema.safeParse(await readJson(req, 4_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid request.");
  const d = parsed.data;
  const linkRef = randomId(12);
  const copy = await reviewCopy(account.id, d.renderId, linkRef, 0, "Version 1");
  if (!copy.ok) return jsonError(copy.status, copy.error);
  try {
    const link = await newLink(reviewSecret());
    const pw = d.password ? await hashPassword(d.password) : null;
    const created = await serverRpc<{ id: string }>("server_review_create", {
      p_user_id: account.id, p_title: d.title || "Untitled video", p_token_nonce: link.nonce, p_token_hash: link.hash, p_workspace_id: d.workspaceId ?? null,
      p_password_salt: pw?.salt ?? null, p_password_hash: pw?.hash ?? null,
      p_expires_at: d.expiresInDays ? new Date(Date.now() + d.expiresInDays * 86_400_000).toISOString() : null,
      p_allow_download: d.allowDownload, p_version: copy.version,
    });
    return NextResponse.json({ id: created.id, url: await shareUrl(link.nonce) }, { status: 201 });
  } catch (err) {
    await removeVideos([copy.version.video_key]);
    const msg = (err as Error).message;
    console.error("[review] create failed:", msg);
    if (/forbidden/.test(msg)) return jsonError(403, "You can share to this team only as its owner or an editor.");
    return jsonError(500, "The review link couldn't be made. Please try again.");
  }
}
