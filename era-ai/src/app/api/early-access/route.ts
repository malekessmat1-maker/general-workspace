import { NextResponse } from "next/server";
import { z } from "zod";
import { EARLY_ACCESS_COOKIE, accessToken, earlyAccessCode, normaliseCode } from "@/lib/early-access";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";

/** Checks an early-access code and, if it's right, lets this browser in. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  // Slow guessing right down.
  const limited = limit(req, "early-access", 8, 10 * 60_000);
  if (limited) return limited;
  let body;
  try {
    body = z.object({ code: z.string().max(100) }).safeParse(await readJson(req, 2_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!body.success) return jsonError(400, "Enter your access code.");
  if (normaliseCode(body.data.code) !== normaliseCode(earlyAccessCode())) return jsonError(401, "That code isn’t right. Check it and try again.");
  const res = NextResponse.json({ ok: true });
  res.cookies.set(EARLY_ACCESS_COOKIE, await accessToken(earlyAccessCode()), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 90,
  });
  return res;
}
