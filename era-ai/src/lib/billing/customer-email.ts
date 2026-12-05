import "server-only";
import type { EmailOptions } from "./notices";

/**
 * Sends one billing email to a customer through Resend's HTTP API: plain text,
 * plus an HTML body and a different sender when given (the welcome email).
 * Returns false when email isn't configured (RESEND_API_KEY, and a sender on a
 * domain verified in Resend) or the send fails; the notice is then recorded as
 * not sent, and nothing else depends on it.
 */
export async function sendCustomerEmail(to: string, subject: string, text: string, opts: EmailOptions = {}): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const from = opts.from ?? process.env.EMAIL_FROM ?? "Era AI <notifications@era-ai.com>";
  if (!key) {
    console.info(`[billing email] not sent (email isn't configured): ${subject}`);
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, text, ...(opts.html ? { html: opts.html } : {}), ...(opts.replyTo ? { reply_to: opts.replyTo } : {}) }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error(`[billing email] Resend responded ${res.status}`);
    return res.ok;
  } catch (err) {
    console.error("[billing email] failed:", (err as Error).message);
    return false;
  }
}
