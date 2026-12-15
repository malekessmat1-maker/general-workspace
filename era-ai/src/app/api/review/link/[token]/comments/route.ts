import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { onConvex } from "@/lib/backend";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { currentUser, serverRpc } from "@/lib/supabase/server";
import { notifyReview, openForReviewer, reviewUrl } from "@/lib/review/server";
import { sha256Hex } from "@/lib/review/tokens";

type Ctx = RouteContext<"/api/review/link/[token]/comments">;
const gone = () => jsonError(404, "This review link isn't available.", { code: "gone" });
const KEY = /^[A-Za-z0-9_-]{20,64}$/;

async function access(req: Request, ctx: Ctx) {
  if (!onConvex()) return { error: gone() };
  const { token } = await ctx.params;
  const viewer = await currentUser().catch(() => null);
  const r = await openForReviewer(token, await cookies(), viewer?.id ?? null);
  if (!r) return { error: gone() };
  if (!r.unlocked) return { error: jsonError(401, "Enter the password first.", { code: "locked" }) };
  return { r, token, viewer };
}

function failed(err: unknown) {
  const msg = (err as Error).message.replace(/^server_review_\w+: /, "");
  if (/isn't available|not found/.test(msg)) return gone();
  if (/limit|Too many/.test(msg)) return jsonError(429, msg);
  if (/^(Write a comment|Add your name|Only the person)/.test(msg)) return jsonError(400, msg);
  console.error("[review] comment failed:", msg);
  return jsonError(400, "That comment couldn't be saved.");
}

export async function GET(req: Request, ctx: Ctx) {
  const limited = limit(req, "review-comments", 120);
  if (limited) return limited;
  const a = await access(req, ctx);
  if (a.error) return a.error;
  try {
    const r = await serverRpc<{ comments: unknown[]; people: string[] }>("server_review_comments", { p_token_hash: a.r.hash });
    return NextResponse.json(r, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    return failed(err);
  }
}

const stroke = z.object({ color: z.string().regex(/^#[0-9a-fA-F]{6}$/), points: z.array(z.tuple([z.number(), z.number()])).min(1).max(400) });
const addSchema = z.object({
  version: z.number().int().min(0).max(100),
  frame: z.number().int().min(0).max(24 * 3600 * 120),
  fps: z.number().int().min(1).max(120),
  x: z.number().min(0).max(1).nullable().optional(),
  y: z.number().min(0).max(1).nullable().optional(),
  drawing: z.array(stroke).max(20).nullable().optional(),
  body: z.string().max(4000).default(""),
  name: z.string().trim().max(80).default(""),
  /** A random key this browser keeps, so its author can delete the comment later. */
  authorKey: z.string().regex(KEY).nullable().optional(),
  parentId: z.string().max(64).nullable().optional(),
});

/** Adds a comment at a frame (with an optional pin and drawing), or a reply. Emails the owner and anyone @mentioned. */
export async function POST(req: Request, ctx: Ctx) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "review-comment", 20);
  if (limited) return limited;
  const a = await access(req, ctx);
  if (a.error) return a.error;
  let parsed;
  try {
    parsed = addSchema.safeParse(await readJson(req, 64_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, "That comment couldn't be read.");
  const d = parsed.data;
  try {
    const r = await serverRpc<{ comment: unknown; notify: { to: string; reason: "comment" | "mention" }[]; title: string; author: string }>("server_review_comment_add", {
      p_token_hash: a.r.hash, p_version: d.version, p_frame: d.frame, p_fps: d.fps, p_x: d.x ?? null, p_y: d.y ?? null, p_drawing: d.drawing ?? null,
      p_body: d.body, p_author_name: d.name, p_author_key_hash: d.authorKey ? await sha256Hex(d.authorKey) : null, p_user_id: a.viewer?.id ?? null,
      p_parent_id: d.parentId ?? null,
    });
    for (const n of r.notify) await notifyReview(n.reason, n.to, { title: r.title, who: r.author, text: d.body, url: reviewUrl(a.token) });
    return NextResponse.json({ comment: r.comment }, { status: 201 });
  } catch (err) {
    return failed(err);
  }
}

/** Resolve or reopen a comment. */
export async function PATCH(req: Request, ctx: Ctx) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "review-resolve", 60);
  if (limited) return limited;
  const a = await access(req, ctx);
  if (a.error) return a.error;
  let parsed;
  try {
    parsed = z.object({ id: z.string().max(64), resolved: z.boolean(), name: z.string().trim().max(80).default("") }).safeParse(await readJson(req, 1_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, "Invalid request.");
  try {
    await serverRpc("server_review_comment_resolve", { p_token_hash: a.r.hash, p_comment_id: parsed.data.id, p_resolved: parsed.data.resolved, p_by: a.r.link.viewer ?? (parsed.data.name || "Someone") });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failed(err);
  }
}

/** Deletes a comment: its author (this browser's key, or their account) or the video's owner. */
export async function DELETE(req: Request, ctx: Ctx) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const a = await access(req, ctx);
  if (a.error) return a.error;
  let parsed;
  try {
    parsed = z.object({ id: z.string().max(64), authorKey: z.string().regex(KEY).nullable().optional() }).safeParse(await readJson(req, 1_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, "Invalid request.");
  try {
    await serverRpc("server_review_comment_delete", {
      p_token_hash: a.r.hash, p_comment_id: parsed.data.id, p_author_key_hash: parsed.data.authorKey ? await sha256Hex(parsed.data.authorKey) : null, p_user_id: a.viewer?.id ?? null,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return failed(err);
  }
}
