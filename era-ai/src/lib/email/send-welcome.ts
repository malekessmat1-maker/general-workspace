import "server-only";
import { welcomeSender, type WelcomeEmail } from "./welcome";

/**
 * Sends a welcome email through Resend from WELCOME_EMAIL_FROM (default contact@eraai.live),
 * with replies going to WELCOME_EMAIL_REPLY_TO (default contact@eraai.live).
 * Returns false when RESEND_API_KEY isn't set or Resend refuses the message.
 */
export async function sendWelcomeEmail(to: string, email: WelcomeEmail): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.info(`[welcome email] not sent (RESEND_API_KEY isn't set): ${email.subject}`);
    return false;
  }
  const { from, replyTo } = welcomeSender();
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], reply_to: replyTo, subject: email.subject, text: email.text, html: email.html }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error(`[welcome email] Resend responded ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
    return res.ok;
  } catch (err) {
    console.error("[welcome email] failed:", (err as Error).message);
    return false;
  }
}
