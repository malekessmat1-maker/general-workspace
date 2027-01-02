import { NextResponse } from "next/server";
import { cronAuthorized } from "@/lib/cron-auth";
import { finishInstagramReel } from "@/lib/social/api";
import { isPlatform } from "@/lib/social/platforms";
import { publishNow } from "@/lib/social/publish";
import { offered, tokensFor } from "@/lib/social/server";
import { serverRpc } from "@/lib/supabase/server";

export const maxDuration = 300;

type Due = { id: string; user_ref: string; platform: string; render_id: string; title: string; caption: string; privacy: string; status: string; remote_id: string | null };

/**
 * Called every 5 minutes by Convex (convex/socialDue.ts). Publishes scheduled posts whose time has come and finishes
 * Instagram Reels the platform was processing. Each post is claimed in Convex first so overlapping runs don't post twice.
 * Needs `Authorization: Bearer <CRON_SECRET>` (SEC-03 L2): without it anyone could make it run. Convex sends the same
 * secret, so CRON_SECRET must be set in both the Next.js and the Convex environment.
 */
export async function POST(req: Request) {
  if (!cronAuthorized(req)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!offered().length) return NextResponse.json({ done: 0 });
  let due: Due[] = [];
  try {
    due = await serverRpc<Due[]>("server_social_due", { p_limit: 10 });
  } catch {
    return NextResponse.json({ done: 0 }, { status: 503 });
  }
  let done = 0;
  for (const p of due) {
    if (!isPlatform(p.platform)) continue;
    const update = (status: string, extra: Record<string, string | null> = {}) => serverRpc("server_social_post_update", { p_post_id: p.id, p_status: status, ...extra });
    try {
      if (p.status === "processing" && p.platform === "instagram" && p.remote_id) {
        const t = await tokensFor(p.user_ref, "instagram");
        if (!t) throw new Error("Instagram was disconnected.");
        const r = await finishInstagramReel(t.tokens.access, t.account.account_id, p.remote_id);
        if (r) await update(r.status, { p_remote_id: r.remoteId, p_url: r.url });
        else await update("processing");
      } else if (p.status === "scheduled") {
        const r = await publishNow(p.user_ref, p.platform, p.render_id, { title: p.title, caption: p.caption, privacy: p.privacy, publishAt: null });
        await update(r.status, { p_remote_id: r.remoteId, p_url: r.url });
      }
      done++;
    } catch (err) {
      await update("failed", { p_error: (err as Error).message.slice(0, 300) }).catch(() => null);
    }
  }
  return NextResponse.json({ done });
}
