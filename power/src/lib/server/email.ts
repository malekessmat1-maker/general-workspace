import "server-only";
import { q, one, id } from "./db";
import { getSetting, setSetting } from "./notify";
import { smtpSend } from "./smtp";

/*
 * Automatic emails, sent from POWER's Google Workspace mailbox (contact@powerstudios.online) through the Gmail API.
 * Setup lives in Admin → Emails: a Google OAuth client (also used for "Sign in with Google") and a one-time
 * "Connect Gmail" that stores a refresh token allowed only to send mail. Every email is logged in email_log.
 */

export const SENDER_NAME = "POWER Studios";
export const SENDER_EMAIL = "contact@powerstudios.online";

export async function googleClient(): Promise<{
  id: string;
  secret: string;
} | null> {
  const cid =
    process.env.GOOGLE_CLIENT_ID || (await getSetting("google_client_id"));
  const secret =
    process.env.GOOGLE_CLIENT_SECRET ||
    (await getSetting("google_client_secret"));
  return cid && secret ? { id: cid, secret } : null;
}

/** Gmail app password (Google Account → App passwords): the simplest way to send from contact@. */
export async function smtpConfig(): Promise<{
  user: string;
  pass: string;
} | null> {
  const user = process.env.SMTP_USER || (await getSetting("smtp_user"));
  const pass = process.env.SMTP_PASS || (await getSetting("smtp_pass"));
  return user && pass ? { user, pass: pass.replace(/\s+/g, "") } : null;
}

export async function gmailStatus() {
  const [client, refresh, sender, smtp] = await Promise.all([
    googleClient(),
    getSetting("gmail_refresh_token"),
    getSetting("gmail_sender"),
    smtpConfig(),
  ]);
  return {
    hasClient: Boolean(client),
    connected: Boolean(smtp || (client && refresh)),
    via: smtp
      ? ("app_password" as const)
      : client && refresh
        ? ("oauth" as const)
        : null,
    sender: smtp?.user || sender || null,
  };
}

let cached: { token: string; exp: number } | null = null;

async function accessToken() {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;
  const client = await googleClient();
  const refresh = await getSetting("gmail_refresh_token");
  if (!client || !refresh)
    throw new Error("Gmail is not connected (Admin → Emails)");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: client.id,
      client_secret: client.secret,
      refresh_token: refresh,
      grant_type: "refresh_token",
    }),
  });
  const data = (await r.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    error?: string;
    error_description?: string;
  };
  if (!data.access_token) {
    if (data.error === "invalid_grant")
      await setSetting("gmail_refresh_token", null);
    throw new Error(
      `Google token error: ${data.error_description || data.error || r.status}`,
    );
  }
  cached = {
    token: data.access_token,
    exp: Date.now() + (data.expires_in ?? 3600) * 1000,
  };
  return cached.token;
}

export function clearGmailCache() {
  cached = null;
}

const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64");
const encodeHeader = (s: string) =>
  /^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${b64(s)}?=`;

function mime(
  to: string,
  subject: string,
  html: string,
  text: string,
  from: string,
  replyTo: string = SENDER_EMAIL,
) {
  const boundary = `pwr_${Math.random().toString(36).slice(2)}`;
  const wrap = (s: string) => b64(s).replace(/.{76}/g, "$&\r\n");
  return [
    `From: ${encodeHeader(SENDER_NAME)} <${from}>`,
    `To: ${to}`,
    `Reply-To: ${/^[^\s@<>]+@[^\s@<>]+$/.test(replyTo) ? replyTo : SENDER_EMAIL}`,
    `Subject: ${encodeHeader(subject)}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    wrap(text),
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    wrap(html),
    `--${boundary}--`,
    "",
  ].join("\r\n");
}

/** Real inbox? Code-only client accounts carry a placeholder address that must never be mailed. */
export const isMailable = (email: string | null | undefined): email is string =>
  Boolean(
    email &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
    !email.endsWith(".invalid"),
  );

/** Never throws: an email problem must not break a sign-up or a payment. */
export async function sendEmail(m: {
  to: string;
  subject: string;
  html: string;
  text: string;
  kind: string;
  orderId?: string | null;
  userId?: string | null;
  /** Client code tracking (purchase emails). */
  portalCode?: string | null;
  packageId?: string | null;
  projectId?: string | null;
  /** Keep a copy of the plain-text body in the log (what exactly the client received). */
  keepText?: boolean;
  /** Where replies go (default: contact@). */
  replyTo?: string;
  /** Set when a safety check failed: the email is NOT sent, only logged as "blocked". */
  blocked?: string | null;
}) {
  let status = "sent";
  let error: string | null = null;
  if (!isMailable(m.to)) return { ok: false, error: "No real email address" };
  if (m.blocked) {
    status = "blocked";
    error = m.blocked;
  } else
  try {
    const smtp = await smtpConfig();
    if (smtp) {
      await smtpSend({
        host: "smtp.gmail.com",
        port: 465,
        user: smtp.user,
        pass: smtp.pass,
        from: smtp.user,
        to: m.to,
        message: mime(m.to, m.subject, m.html, m.text, smtp.user, m.replyTo),
      });
    } else {
      const token = await accessToken();
      const from = (await getSetting("gmail_sender")) || SENDER_EMAIL;
      const raw = Buffer.from(
        mime(m.to, m.subject, m.html, m.text, from, m.replyTo),
        "utf8",
      ).toString("base64url");
      const r = await fetch(
        "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
        {
          method: "POST",
          headers: {
            authorization: `Bearer ${token}`,
            "content-type": "application/json",
          },
          body: JSON.stringify({ raw }),
        },
      );
      if (!r.ok) {
        const d = (await r.json().catch(() => ({}))) as {
          error?: { message?: string };
        };
        throw new Error(
          `Gmail HTTP ${r.status}: ${d.error?.message ?? ""}`.trim(),
        );
      }
    }
  } catch (e) {
    status = /not connected/.test(String(e)) ? "not_configured" : "failed";
    error = e instanceof Error ? e.message : String(e);
    console.error(`[email] ${m.kind} to ${m.to} not sent:`, error);
  }
  try {
    await q(
      `insert into email_log (id, kind, to_email, subject, status, error, order_id, user_id, portal_code, package_id, project_id, body_text)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [
        id("eml"),
        m.kind,
        m.to,
        m.subject,
        status,
        error,
        m.orderId ?? null,
        m.userId ?? null,
        m.portalCode ?? null,
        m.packageId ?? null,
        m.projectId ?? null,
        m.keepText ? m.text : null,
      ],
    );
  } catch (e) {
    console.error("[email] could not log", e);
  }
  return { ok: status === "sent", error };
}

export async function purchaseEmailAlreadySent(orderId: string) {
  return Boolean(
    await one(
      `select 1 from email_log where order_id = $1 and kind = 'purchase' and status = 'sent'`,
      [orderId],
    ),
  );
}
