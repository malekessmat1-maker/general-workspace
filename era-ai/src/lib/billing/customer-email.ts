import "server-only";
import { sendEmail } from "@/lib/email";
import type { EmailOptions } from "./notices";

/**
 * Sends one billing email to a customer (lib/email.ts: Resend, else Convex's mailer over Gmail SMTP): plain text,
 * plus an HTML body and a different sender when given (the welcome email). Returns false when email isn't configured
 * or the send fails; the notice is then recorded as not sent, and nothing else depends on it.
 */
export async function sendCustomerEmail(to: string, subject: string, text: string, opts: EmailOptions = {}): Promise<boolean> {
  const ok = await sendEmail(to, subject, text, opts);
  if (!ok) console.info(`[billing email] not sent: ${subject}`);
  return ok;
}
