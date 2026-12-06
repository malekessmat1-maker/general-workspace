import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { isRowId } from "@/lib/ids";
import { composeCaption } from "@/lib/social/api";
import { PLATFORM_DEFS, isPlatform } from "@/lib/social/platforms";
import { publishNow } from "@/lib/social/publish";
import { offered, renderSource } from "@/lib/social/server";
import { serverRpc } from "@/lib/supabase/server";

export const maxDuration = 300;

const schema = z.object({
  platform: z.string(),
  renderId: z.string().max(64),
  title: z.string().trim().min(1).max(100),
  description: z.string().max(4000).default(""),
  hashtags: z.array(z.string().max(60)).max(30).default([]),
  privacy: z.string().max(40).optional(),
  publishAt: z.string().datetime().nullable().optional(),
});

/** Finished renders are kept 24 hours, so a post Era sends later must go out within 20. YouTube schedules itself. */
const LATER_MAX_MS = 20 * 3_600_000;

/**
 * Posts a finished edit to a connected account, now or at a set time. Defaults to the most private setting the
 * platform has (YouTube private, TikTok only me): the customer chooses to go public.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const limited = limit(req, "social-post", 10);
  if (limited) return limited;
  const parsed = schema.safeParse(await readJson(req, 12_000).catch(() => null));
  if (!parsed.success) return jsonError(400, "Add a title, then try again.");
  const b = parsed.data;
  if (!isPlatform(b.platform) || !offered().includes(b.platform) || !isRowId(b.renderId)) return jsonError(404, "Not found.");
  const d = PLATFORM_DEFS[b.platform];
  if (!d.can.post) return jsonError(400, `${d.name} doesn't let apps post videos.`);
  const privacy = b.privacy && d.privacy.some((x) => x.id === b.privacy) ? b.privacy : d.privacy[0].id;
  const at = b.publishAt ? Date.parse(b.publishAt) : null;
  if (at !== null) {
    if (at < Date.now() + 5 * 60_000) return jsonError(400, "Pick a time at least 5 minutes from now.");
    if (!d.can.schedule && at > Date.now() + LATER_MAX_MS) return jsonError(400, `Era can schedule ${d.name} posts up to 20 hours ahead.`);
    if (at > Date.now() + 180 * 86_400_000) return jsonError(400, "Pick a time within 6 months.");
  }
  if (!(await renderSource(account.id, b.renderId))) return jsonError(410, "This video has expired. Render it again from the chat, then post it.");
  const caption = composeCaption(b.description, b.hashtags, b.platform === "youtube" ? 5000 : 2200);
  const record = (status: string, extra: Record<string, string | null> = {}) =>
    serverRpc<{ id: string }>("server_social_post_create", {
      p_user_id: account.id, p_platform: b.platform, p_render_id: b.renderId, p_title: b.title, p_caption: caption, p_privacy: privacy, p_status: status,
      p_publish_at: at ? new Date(at).toISOString() : null, ...extra,
    });
  try {
    // Later, on a platform without scheduling: Era posts it when the time comes (convex/socialDue.ts).
    if (at !== null && !d.can.schedule) {
      const r = await record("scheduled");
      return NextResponse.json({ id: r.id, status: "scheduled", publishAt: new Date(at).toISOString() }, { status: 201 });
    }
    const res = await publishNow(account.id, b.platform, b.renderId, { title: b.title, caption, privacy, publishAt: at ? new Date(at).toISOString() : null });
    const r = await record(res.status, { p_remote_id: res.remoteId, p_url: res.url });
    return NextResponse.json({ id: r.id, status: res.status, url: res.url }, { status: 201 });
  } catch (err) {
    const message = (err as Error).message.slice(0, 300);
    await record("failed", { p_error: message }).catch(() => null);
    return jsonError(502, message);
  }
}
