import "server-only";
import { sendEmail } from "./email";

/**
 * Sends an internal notification email to OPS_EMAIL (lib/email.ts: Resend, else Convex's mailer). Without a provider
 * the event is only logged (no customer data in logs beyond the reference).
 */
export async function notifyOps(subject: string, text: string, ref: string): Promise<void> {
  const to = process.env.OPS_EMAIL || "eraaistudios1@gmail.com";
  if (!(await sendEmail(to, subject, text))) console.info(`[notify] ${subject} (${ref}) — email not sent (not configured or refused)`);
}
