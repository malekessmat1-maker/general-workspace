import { NextResponse } from "next/server";
import { z } from "zod";
import { sendWelcomeEmail } from "@/lib/email/send-welcome";
import { waitlistWelcome } from "@/lib/email/welcome";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { isEmail } from "@/lib/web3forms";

/**
 * Sends the "welcome to the waitlist" email to someone who just joined on /early-access.
 * The sign-up itself still goes to the Era inbox through Web3Forms; this only welcomes them.
 * Rate-limited per visitor and per address so it can't be used to flood an inbox.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "waitlist", 5, 10 * 60_000);
  if (limited) return limited;
  let body;
  try {
    body = z.object({ email: z.string().max(254), botcheck: z.string().max(200).optional() }).safeParse(await readJson(req, 2_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!body.success || !isEmail(body.data.email)) return jsonError(400, "Enter a valid email address.");
  // Honeypot filled in: a bot. Answer as if it worked and send nothing.
  if (body.data.botcheck) return NextResponse.json({ ok: true });
  const email = body.data.email.trim().toLowerCase();
  // One welcome per address per day, however often the form is submitted.
  if (!rateLimit(`waitlist-email:${email}`, 1, 24 * 60 * 60_000).ok) return NextResponse.json({ ok: true, sent: false });
  const sent = await sendWelcomeEmail(email, waitlistWelcome());
  return NextResponse.json({ ok: true, sent });
}
