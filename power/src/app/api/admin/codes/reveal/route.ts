import { NextResponse } from "next/server";
import { z } from "zod";
import { q } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { handle, HttpError } from "@/lib/server/http";
import { codeAttemptsExceeded, materializeCodes, revealCode, unlockCodeSheet } from "@/lib/server/adminCode";

/** Admin/PM: type the admin access code to reveal the client portal codes. */
export const POST = handle(async (req: Request) => {
  await requireUser(["admin", "pm"]);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (codeAttemptsExceeded(ip)) throw new HttpError(429, "Too many attempts. Please wait 15 minutes and try again.");
  const { accessCode } = z.object({ accessCode: z.string().trim().min(1).max(80) }).parse(await req.json().catch(() => ({})));
  const key = await unlockCodeSheet(accessCode);
  if (!key) throw new HttpError(401, "That isn't the admin access code (use the full admin password).");
  await materializeCodes(key);
  const rows = await q<{ lookup: string; code_cipher: string | null }>(`select lookup, code_cipher from client_codes where code_cipher is not null`);
  const codes: Record<string, string> = {};
  for (const r of rows) {
    const code = revealCode(key, r.code_cipher);
    if (code) codes[r.lookup] = code;
  }
  return NextResponse.json({ codes }, { headers: { "cache-control": "no-store" } });
});
