import { NextResponse } from "next/server";
import { z } from "zod";
import { createHash, timingSafeEqual } from "node:crypto";
import { createSession } from "@/lib/server/auth";
import { handle, HttpError } from "@/lib/server/http";
import { adminCodeUser, resolveClientCode } from "@/lib/server/booster";

const Body = z.object({ code: z.string().trim().min(1).max(80) });

// Per-instance limiter. Use a shared store (e.g. Upstash) when running several instances.
const attempts = new Map<string, { n: number; reset: number }>();
function limited(ip: string) {
  const now = Date.now();
  const a = attempts.get(ip);
  if (!a || a.reset < now) {
    attempts.set(ip, { n: 1, reset: now + 15 * 60_000 });
    return false;
  }
  return ++a.n > Number(process.env.POWER_CODE_ATTEMPTS ?? 12);
}

const digest = (s: string) => createHash("sha256").update(s).digest();

// Case-insensitive: the code box capitalises letters on phone keyboards.
function isAdminCode(input: string) {
  const expected = process.env.ADMIN_ACCESS_CODE?.trim();
  if (!expected) return false;
  return timingSafeEqual(digest(input.trim().toLowerCase()), digest(expected.toLowerCase()));
}

/** One box for every code: client portal codes open BOOSTER, the admin access code opens the studio. */
export const POST = handle(async (req: Request) => {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip)) throw new HttpError(429, "Too many attempts. Please wait 15 minutes and try again.");
  const { code } = Body.parse(await req.json().catch(() => ({})));

  if (isAdminCode(code)) {
    await createSession(await adminCodeUser());
    return NextResponse.json({ redirect: "/admin" });
  }
  const r = await resolveClientCode(code);
  if (!r.ok) throw new HttpError(r.status, r.error);
  await createSession(r.userId);
  return NextResponse.json({ redirect: `/portal/projects/${r.projectId}` });
});
