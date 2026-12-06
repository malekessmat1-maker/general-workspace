import { NextResponse } from "next/server";
import { z } from "zod";
import { createSession } from "@/lib/server/auth";
import { handle, HttpError } from "@/lib/server/http";
import { adminCodeUser, resolveClientCode } from "@/lib/server/booster";
import { isAdminCode, codeAttemptsExceeded } from "@/lib/server/adminCode";

const Body = z.object({ code: z.string().trim().min(1).max(80) });

/** One box for every code: client portal codes open BOOSTER, the admin access code opens the studio. */
export const POST = handle(async (req: Request) => {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (codeAttemptsExceeded(ip)) throw new HttpError(429, "Too many attempts. Please wait 15 minutes and try again.");
  const { code } = Body.parse(await req.json().catch(() => ({})));

  if (await isAdminCode(code)) {
    await createSession(await adminCodeUser());
    return NextResponse.json({ redirect: "/admin" });
  }
  const r = await resolveClientCode(code);
  if (!r.ok) throw new HttpError(r.status, r.error);
  await createSession(r.userId);
  return NextResponse.json({ redirect: `/portal/projects/${r.projectId}` });
});
