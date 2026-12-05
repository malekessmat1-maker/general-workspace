/**
 * Welcome emails: one for joining the waitlist, one for a customer's first paid plan.
 * Pure templates (no I/O), shared by the Next.js routes and the Convex webhooks.
 *
 * Both are sent from WELCOME_EMAIL_FROM, which defaults to contact@eraai.live. That
 * domain must be verified in Resend (or be the SMTP account's own address) for the
 * emails to be delivered; see docs/welcome-emails.md.
 */

export const DEFAULT_WELCOME_FROM = "Era AI <contact@eraai.live>";
export const DEFAULT_WELCOME_REPLY_TO = "contact@eraai.live";

export type WelcomeEmail = { subject: string; text: string; html: string };

/** Sender and reply-to for welcome emails, from the environment. */
export function welcomeSender(env: Record<string, string | undefined> = process.env): { from: string; replyTo: string } {
  return {
    from: env.WELCOME_EMAIL_FROM?.trim() || DEFAULT_WELCOME_FROM,
    replyTo: env.WELCOME_EMAIL_REPLY_TO?.trim() || DEFAULT_WELCOME_REPLY_TO,
  };
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** A simple, table-based layout that renders in Gmail, Outlook and Apple Mail. */
function layout(o: { preheader: string; heading: string; paragraphs: string[]; cta?: { label: string; url: string } }): string {
  const p = o.paragraphs.map((t) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#3A3731;">${escapeHtml(t)}</p>`).join("");
  const cta = o.cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;"><tr><td style="border-radius:999px;background:#2F5BEA;"><a href="${escapeHtml(o.cta.url)}" style="display:inline-block;padding:12px 24px;font-size:15px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:999px;">${escapeHtml(o.cta.label)}</a></td></tr></table>`
    : "";
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(o.heading)}</title></head>
<body style="margin:0;padding:0;background:#F3F0E8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<span style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(o.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3F0E8;padding:32px 16px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FBFAF6;border-radius:16px;padding:40px 32px;">
<tr><td>
<p style="margin:0 0 28px;font-size:18px;font-weight:700;letter-spacing:-0.01em;color:#12110F;">Era AI<span style="color:#FF5A1F;">.</span></p>
<h1 style="margin:0 0 20px;font-size:26px;line-height:1.25;font-weight:700;color:#12110F;">${escapeHtml(o.heading)}</h1>
${p}${cta}
<p style="margin:24px 0 0;font-size:16px;line-height:1.6;color:#3A3731;">— The Era AI team</p>
</td></tr></table>
<p style="margin:20px 0 0;font-size:12px;line-height:1.5;color:#5E5A52;">Questions? Just reply to this email or write to <a href="mailto:contact@eraai.live" style="color:#1F45C7;">contact@eraai.live</a>.</p>
</td></tr></table>
</body></html>`;
}

const text = (heading: string, paragraphs: string[], cta?: { label: string; url: string }) =>
  [heading, ...paragraphs, cta && `${cta.label}: ${cta.url}`, "— The Era AI team", "Questions? Just reply to this email or write to contact@eraai.live."].filter(Boolean).join("\n\n");

/** Sent once someone joins the waitlist. */
export function waitlistWelcome(): WelcomeEmail {
  const heading = "You're on the Era AI waitlist";
  const paragraphs = [
    "Thanks for joining the waitlist. You're officially on the list for early access to Era — the AI editing system that edits your footage and builds the motion around it, in your own style.",
    "We're letting people in a few at a time. When your spot opens, we'll email you an access code so you can start editing straight away.",
    "Until then, keep an eye on your inbox. If you have a question or want to tell us what you'd use Era for, just reply to this email — we read every one.",
  ];
  return {
    subject: "Welcome to the Era AI waitlist",
    text: text(heading, paragraphs),
    html: layout({ preheader: "You're on the list. We'll email your access code when your spot opens.", heading, paragraphs }),
  };
}

/** Sent once, after a customer's first plan payment goes through. */
export function paidWelcome(o: { planName: string | null; appUrl: string }): WelcomeEmail {
  const plan = o.planName ? `the Era ${o.planName} plan` : "your Era plan";
  const heading = "Welcome to Era AI";
  const paragraphs = [
    `Thank you for subscribing — your payment went through and ${plan} is now active.`,
    "Your credits are already in your account. Upload your footage, pick your style, and Era will edit it and build the motion around it.",
    "You can see your credits, invoices and plan details any time in your billing settings. If you need anything at all, just reply to this email.",
  ];
  const cta = { label: "Start editing", url: o.appUrl };
  return {
    subject: o.planName ? `Welcome to Era AI — your ${o.planName} plan is active` : "Welcome to Era AI — your plan is active",
    text: text(heading, paragraphs, cta),
    html: layout({ preheader: `Your payment went through and ${plan} is active.`, heading, paragraphs, cta }),
  };
}
