import "server-only";
import { onConvex } from "@/lib/backend";
import { gatewayRpc } from "@/lib/convex/server";

/**
 * One plain-text email from the Next.js server. Resend's HTTP API when RESEND_API_KEY is set; otherwise, on Convex
 * (ERA_BACKEND=convex), the message is handed to Convex (rpc/mail.ts → mailer.ts), which sends it over the Gmail SMTP
 * account from a Node action, so the Cloudflare Worker never opens an SMTP connection. Returns whether a provider
 * accepted the message; never throws.
 */
export type SendEmailOptions = { html?: string; from?: string; replyTo?: string };

/** `opts`: an HTML body, a different sender and a reply-to address (Resend only; the Convex mailer sends the text). */
export async function sendEmail(to: string, subject: string, text: string, opts: SendEmailOptions = {}): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (key) {
    const from = opts.from ?? process.env.EMAIL_FROM ?? "Era AI <notifications@era-ai.com>";
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [to], subject, text, ...(opts.html ? { html: opts.html } : {}), ...(opts.replyTo ? { reply_to: opts.replyTo } : {}) }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) console.error(`[email] Resend responded ${res.status}`);
      return res.ok;
    } catch (err) {
      console.error("[email] Resend failed:", (err as Error).message);
      return false;
    }
  }
  if (onConvex() && process.env.ERA_SERVER_TOKEN) {
    try {
      return Boolean(await gatewayRpc<boolean>("server_mail_send", { p_to: to, p_subject: subject, p_text: text }));
    } catch (err) {
      console.error("[email] Convex mail failed:", (err as Error).message);
      return false;
    }
  }
  return false;
}
