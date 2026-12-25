import { NextResponse } from "next/server";
import { z } from "zod";
import { createSession, ADMIN_CODE_USER_ID } from "@/lib/server/auth";
import { handle, HttpError } from "@/lib/server/http";
import { databaseAvailable } from "@/lib/server/db";
import { adminCodeUser } from "@/lib/server/booster";
import { isAdminCode, codeAttemptsExceeded } from "@/lib/server/adminCode";

const Body = z.object({ code: z.string().trim().min(1).max(80) });

/** Admin-only sign-in: accepts the admin access code and nothing else. */
export const POST = handle(async (req: Request) => {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (codeAttemptsExceeded(ip)) throw new HttpError(429, "Too many attempts. Please wait 15 minutes and try again.");
  const { code } = Body.parse(await req.json().catch(() => ({})));
  if (!(await isAdminCode(code))) throw new HttpError(401, "That admin code isn't right.");
  await createSession(databaseAvailable() ? await adminCodeUser() : ADMIN_CODE_USER_ID);
  return NextResponse.json({ redirect: "/admin" });
});
