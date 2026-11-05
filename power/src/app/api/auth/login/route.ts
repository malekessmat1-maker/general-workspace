import { NextResponse } from "next/server";
import { z } from "zod";
import { one } from "@/lib/server/db";
import { createSession, verifyPassword, STAFF_ROLES, type Role } from "@/lib/server/auth";
import { handle, HttpError } from "@/lib/server/http";

const Body = z.object({ email: z.string().trim().toLowerCase().email().max(200), password: z.string().min(1).max(200) });

// Small in-memory limiter (per instance). Use a shared store (e.g. Upstash) for multi-instance deployments.
const attempts = new Map<string, { n: number; reset: number }>();
function limited(key: string) {
  const now = Date.now();
  const a = attempts.get(key);
  if (!a || a.reset < now) {
    attempts.set(key, { n: 1, reset: now + 10 * 60_000 });
    return false;
  }
  a.n++;
  return a.n > 10;
}

export const POST = handle(async (req: Request) => {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const body = Body.parse(await req.json().catch(() => ({})));
  if (limited(`${ip}:${body.email}`)) throw new HttpError(429, "Too many attempts. Please wait a few minutes and try again.");
  const user = await one<{ id: string; password_hash: string; role: Role }>(`select id, password_hash, role from users where email = $1`, [body.email]);
  const ok = user ? await verifyPassword(body.password, user.password_hash) : false;
  if (!user || !ok) throw new HttpError(401, "That email and password combination didn't match.");
  await createSession(user.id);
  return NextResponse.json({ redirect: STAFF_ROLES.includes(user.role) ? "/admin" : "/portal" });
});
