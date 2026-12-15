import { NextResponse } from "next/server";
import { z } from "zod";
import { one } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { SENDER_EMAIL, isMailable, sendEmail } from "@/lib/server/email";

const Body = z.object({
  to: z.string().trim().toLowerCase().email().max(200),
  subject: z.string().trim().min(3).max(200),
  text: z.string().min(20).max(8000),
  html: z.string().min(20).max(20000),
});

/**
 * Admin: send ONE personalised outreach email from contact@powerstudios.online (paced by the caller).
 * Never emails the same address twice, and never anyone who asked not to be contacted (email_log kind 'optout').
 */
export const POST = handle(async (req: Request) => {
  await requireUser(["admin"]);
  const b = Body.parse(await req.json());
  if (!isMailable(b.to)) return NextResponse.json({ ok: false, skipped: "invalid address" });
  const already = await one(`select 1 from email_log where to_email = $1 and kind in ('outreach', 'optout') and status in ('sent', 'optout') limit 1`, [b.to]);
  if (already) return NextResponse.json({ ok: true, skipped: "already contacted or opted out" });
  const r = await sendEmail({ to: b.to, subject: b.subject, text: b.text, html: b.html, kind: "outreach", replyTo: SENDER_EMAIL, keepText: true });
  return NextResponse.json({ ok: r.ok, error: r.error ?? null });
});
