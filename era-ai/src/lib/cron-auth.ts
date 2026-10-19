import { timingSafeEqual } from "node:crypto";

/** A request from Vercel Cron: `Authorization: Bearer <CRON_SECRET>`. */
export function cronAuthorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization") ?? "";
  if (!secret) return false;
  const a = Buffer.from(given), b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}
