"use node";

import { v } from "convex/values";
import nodemailer from "nodemailer";
import { internalAction } from "./_generated/server";

/**
 * Outgoing email for Convex: Resend when RESEND_API_KEY is set, otherwise SMTP (SMTP_HOST, SMTP_PORT, SMTP_USER,
 * SMTP_PASS, SMTP_SENDER_NAME), the Gmail account the Supabase-era site already sends from. Returns whether a message
 * was handed to a provider; false when neither is configured.
 */
/** `from`, `replyTo` and `html` are optional: the welcome email sets them; other mail is plain text from EMAIL_FROM. */
export type Mail = { to: string; subject: string; text: string; html?: string; from?: string; replyTo?: string };

export function smtpConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
}

export async function sendMail(mail: Mail, env: Record<string, string | undefined> = process.env): Promise<boolean> {
  const key = env.RESEND_API_KEY;
  if (key) {
    const from = mail.from ?? env.EMAIL_FROM ?? "Era AI <notifications@era-ai.com>";
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [mail.to], subject: mail.subject, text: mail.text, ...(mail.html ? { html: mail.html } : {}), ...(mail.replyTo ? { reply_to: mail.replyTo } : {}) }),
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok;
  }
  if (!smtpConfigured(env)) return false;
  const port = Number(env.SMTP_PORT || 465);
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
  const from = mail.from ?? env.EMAIL_FROM ?? `"${env.SMTP_SENDER_NAME || "Era AI"}" <${env.SMTP_USER}>`;
  await transport.sendMail({ from, to: mail.to, subject: mail.subject, text: mail.text, html: mail.html, replyTo: mail.replyTo });
  return true;
}

export const send = internalAction({
  args: { to: v.string(), subject: v.string(), text: v.string() },
  returns: v.boolean(),
  handler: async (_ctx, a) => {
    try {
      return await sendMail(a);
    } catch (err) {
      console.error(`[mail] could not send "${a.subject}":`, (err as Error).message);
      return false;
    }
  },
});
