import "server-only";
import { sendEmail } from "@/lib/email";

/**
 * Sends one plain-text billing email to a customer (lib/email.ts: Resend, else Convex's mailer over Gmail SMTP).
 * Returns false when email isn't configured or the send fails; the notice is then recorded as not sent, and nothing
 * else depends on it.
 */
export async function sendCustomerEmail(to: string, subject: string, text: string): Promise<boolean> {
  const ok = await sendEmail(to, subject, text);
  if (!ok) console.info(`[billing email] not sent: ${subject}`);
  return ok;
}
