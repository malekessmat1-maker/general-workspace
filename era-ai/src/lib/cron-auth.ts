import { timingSafeEqual } from "node:crypto";

/** A request from Vercel Cron: `Authorization: Bearer <CRON_SECRET>`. */
export function cronAuthorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization") ?? "";
  if (!secret) return false;
  const a = Buffer.from(given), b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * A request from Convex itself: `Authorization: Bearer <ERA_SERVER_TOKEN>`. Convex already holds this
 * token (it's what `gateway:call` requires), so no new secret is needed — both sides read the same
 * `process.env.ERA_SERVER_TOKEN`.
 *
 * SECURITY (part-C finding C-5): `/api/social/due` used to answer any caller with no check at all.
 * Each delivery it processes is still claimed in Convex first (so overlapping calls can't double-post),
 * but an unauthenticated caller could still spam it to drive processing posts to "failed" early (after
 * enough `attempts`) and burn platform API quota / function time on demand.
 */
export function convexAuthorized(req: Request): boolean {
  const secret = process.env.ERA_SERVER_TOKEN;
  const given = req.headers.get("authorization") ?? "";
  if (!secret || secret.length < 16) return false;
  const a = Buffer.from(given), b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}
