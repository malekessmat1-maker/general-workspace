import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { onConvex } from "@/lib/backend";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { rowId } from "@/lib/ids";
import { serverRpc } from "@/lib/supabase/server";
import { removeVideos, reviewCopy, reviewSecret, shareUrl, type ReviewSummary } from "@/lib/review/server";
import { hashPassword, newLink } from "@/lib/review/tokens";

export const maxDuration = 120;

const ID = /^[A-Za-z0-9_-]{8,64}$/;

type Ctx = RouteContext<"/api/review/[id]">;

async function guard(req: Request, write: boolean) {
  if (write && !sameOrigin(req)) return { error: jsonError(403, "Cross-site request blocked.") };
  if (!onConvex()) return { error: jsonError(503, "Review links aren't available yet.") };
  const account = await getAccount();
  if (!account) return { error: jsonError(401, "Log in first.", { code: "auth_required" }) };
  return { account };
}

function failed(err: unknown) {
  const msg = (err as Error).message;
  if (/not found/.test(msg)) return jsonError(404, "That review link wasn't found.");
  if (/up to \d+ versions/.test(msg)) return jsonError(409, "This review link already has the most versions it can hold.");
  console.error("[review] update failed:", msg);
  return jsonError(500, "That didn't work. Please try again.");
}

/** One link, for its owner or team. */
export async function GET(req: Request, ctx: Ctx) {
  const g = await guard(req, false);
  if (g.error) return g.error;
  const { id } = await ctx.params;
  if (!ID.test(id)) return jsonError(404, "Not found.");
  try {
    const r = await serverRpc<ReviewSummary & { token_nonce: string; mine: boolean }>("server_review_manage_get", { p_user_id: g.account.id, p_link_id: id });
    const { token_nonce, ...rest } = r;
    return NextResponse.json({ link: { ...rest, url: await shareUrl(token_nonce) } }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    return failed(err);
  }
}

const patchSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  password: z.string().min(4).max(200).nullable().optional(),
  expiresInDays: z.number().int().min(1).max(365).nullable().optional(),
  revoked: z.boolean().optional(),
  allowDownload: z.boolean().optional(),
  /** Make a new link: the old one stops working. */
  newLink: z.boolean().optional(),
});

/** Change a link's title, password, expiry, download setting; revoke it; or replace its URL. */
export async function PATCH(req: Request, ctx: Ctx) {
  const g = await guard(req, true);
  if (g.error) return g.error;
  const { id } = await ctx.params;
  if (!ID.test(id)) return jsonError(404, "Not found.");
  let parsed;
  try {
    parsed = patchSchema.safeParse(await readJson(req, 2_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid request.");
  const d = parsed.data;
  const pw = d.password ? await hashPassword(d.password) : null;
  const link = d.newLink ? await newLink(reviewSecret()) : null;
  try {
    await serverRpc("server_review_update", {
      p_user_id: g.account.id, p_link_id: id, p_title: d.title ?? null,
      p_password_salt: pw?.salt ?? null, p_password_hash: pw?.hash ?? null, p_clear_password: d.password === null,
      p_expires_at: d.expiresInDays ? new Date(Date.now() + d.expiresInDays * 86_400_000).toISOString() : null, p_clear_expiry: d.expiresInDays === null,
      p_revoked: d.revoked ?? null, p_allow_download: d.allowDownload ?? null, p_token_nonce: link?.nonce ?? null, p_token_hash: link?.hash ?? null,
    });
    return NextResponse.json({ ok: true, url: link ? await shareUrl(link.nonce) : undefined });
  } catch (err) {
    return failed(err);
  }
}

/** Adds a newer render as the next version (the decision goes back to open). */
export async function POST(req: Request, ctx: Ctx) {
  const g = await guard(req, true);
  if (g.error) return g.error;
  const limited = limit(req, "review-version", 10);
  if (limited) return limited;
  const { id } = await ctx.params;
  if (!ID.test(id)) return jsonError(404, "Not found.");
  let parsed;
  try {
    parsed = z.object({ renderId: rowId(), label: z.string().trim().max(60).default("") }).safeParse(await readJson(req, 1_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, "Say which video to add.");
  let current: ReviewSummary;
  try {
    current = await serverRpc<ReviewSummary>("server_review_manage_get", { p_user_id: g.account.id, p_link_id: id });
  } catch (err) {
    return failed(err);
  }
  const index = current.versions.length;
  const copy = await reviewCopy(g.account.id, parsed.data.renderId, id, index, parsed.data.label || `Version ${index + 1}`);
  if (!copy.ok) return jsonError(copy.status, copy.error);
  try {
    const r = await serverRpc<{ index: number }>("server_review_add_version", { p_user_id: g.account.id, p_link_id: id, p_version: copy.version });
    return NextResponse.json({ index: r.index }, { status: 201 });
  } catch (err) {
    await removeVideos([copy.version.video_key]);
    return failed(err);
  }
}

/** Deletes the link, its comments and its stored videos. */
export async function DELETE(req: Request, ctx: Ctx) {
  const g = await guard(req, true);
  if (g.error) return g.error;
  const { id } = await ctx.params;
  if (!ID.test(id)) return jsonError(404, "Not found.");
  try {
    const r = await serverRpc<{ video_keys: string[] }>("server_review_delete", { p_user_id: g.account.id, p_link_id: id });
    await removeVideos(r.video_keys);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failed(err);
  }
}
