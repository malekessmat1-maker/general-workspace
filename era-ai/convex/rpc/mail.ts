import { internal } from "../_generated/api";
import { internalMutation } from "../_generated/server";
import { S, fail } from "../lib/util";

/**
 * Outgoing email for the Next.js server (src/lib/email.ts). On Cloudflare Workers the site can't open SMTP sockets
 * cheaply, so it hands the message to Convex, which sends it from a Node action (mailer.ts: Resend, else Gmail SMTP).
 * Queued with the scheduler: the caller gets `true` once the message is accepted, not delivered.
 */
const EMAIL = /^[^\s@<>"]{1,64}@[^\s@<>"]{1,190}\.[A-Za-z]{2,24}$/;

export const server_mail_send = internalMutation({
  args: { p_to: S, p_subject: S, p_text: S },
  handler: async (ctx, a) => {
    const to = a.p_to.trim();
    if (!EMAIL.test(to)) fail("invalid recipient", "22023");
    if (!a.p_subject.trim() || a.p_subject.length > 300) fail("invalid subject", "22023");
    if (a.p_text.length > 50_000) fail("message too long", "22023");
    await ctx.scheduler.runAfter(0, internal.mailer.send, { to, subject: a.p_subject.replace(/[\r\n]+/g, " "), text: a.p_text });
    return true;
  },
});
