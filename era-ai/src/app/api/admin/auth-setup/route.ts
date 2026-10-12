import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { siteUrl } from "@/lib/video/config";

/**
 * One-time Supabase Auth setup through the Supabase Management API, using a
 * personal access token kept only in Vercel (SUPABASE_ACCESS_TOKEN):
 *  - Site URL + redirect URLs → this site (fixes links that open "localhost");
 *  - "Confirm signup" and "Reset password" emails carry a 6-digit code;
 *  - emails are sent through your own SMTP (SMTP_HOST/PORT/USER/PASS), which
 *    Supabase requires before templates can be changed on the free plan.
 * GET shows the current (non-secret) state; POST applies it. Admin or CRON_SECRET only.
 */

const CONFIRM = `<h2>Welcome to Era AI</h2>
<p>Your confirmation code is:</p>
<p style="font-size:28px;font-weight:bold;letter-spacing:6px">{{ .Token }}</p>
<p>Enter it on the sign-up page. It expires in 1 hour.</p>
<p>Or <a href="{{ .ConfirmationURL }}">confirm with this link</a>.</p>`;

const RECOVERY = `<h2>Reset your Era AI password</h2>
<p>Your code is:</p>
<p style="font-size:28px;font-weight:bold;letter-spacing:6px">{{ .Token }}</p>
<p>Enter it on the reset page. It expires in 1 hour. If you didn't ask for this, you can ignore this email.</p>`;

async function authorized(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (secret && given.length === expected.length && timingSafeEqual(given, expected)) return true;
  return Boolean((await getAccount())?.isAdmin);
}

function target() {
  const token = process.env.SUPABASE_ACCESS_TOKEN;
  const ref = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://x.invalid").hostname.split(".")[0];
  return token && ref ? { token, url: `https://api.supabase.com/v1/projects/${ref}/config/auth` } : null;
}

type AuthConfig = Record<string, unknown>;

function summary(c: AuthConfig) {
  const has = (k: string) => typeof c[k] === "string" && (c[k] as string).includes("{{ .Token }}");
  return {
    site_url: c.site_url ?? null,
    uri_allow_list: c.uri_allow_list ?? null,
    confirmation_email_has_code: has("mailer_templates_confirmation_content"),
    recovery_email_has_code: has("mailer_templates_recovery_content"),
    custom_smtp: Boolean(c.smtp_host),
    emails_per_hour: c.rate_limit_email_sent ?? null,
  };
}

export async function GET(req: Request) {
  if (!(await authorized(req))) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const t = target();
  if (!t) return NextResponse.json({ ready: false, reason: "SUPABASE_ACCESS_TOKEN is not set in Vercel." });
  const res = await fetch(t.url, { headers: { Authorization: `Bearer ${t.token}` }, cache: "no-store" });
  if (!res.ok) return NextResponse.json({ ready: false, status: res.status, reason: "Supabase refused the token." });
  return NextResponse.json({ ready: true, current: summary((await res.json()) as AuthConfig) });
}

export async function POST(req: Request) {
  if (!(await authorized(req))) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const t = target();
  if (!t) return NextResponse.json({ ok: false, reason: "SUPABASE_ACCESS_TOKEN is not set in Vercel." }, { status: 400 });
  const headers = { Authorization: `Bearer ${t.token}`, "Content-Type": "application/json" };

  const before = await fetch(t.url, { headers, cache: "no-store" });
  if (!before.ok) return NextResponse.json({ ok: false, status: before.status, reason: "Supabase refused the token." }, { status: 502 });
  const current = (await before.json()) as AuthConfig;

  const site = siteUrl();
  const allow = new Set(String(current.uri_allow_list ?? "").split(",").map((s) => s.trim()).filter(Boolean));
  allow.add(`${site}/**`);
  allow.add(`${site}/auth/callback`);

  const smtp = process.env.SMTP_PASS
    ? {
        smtp_host: process.env.SMTP_HOST ?? "smtp.gmail.com",
        smtp_port: process.env.SMTP_PORT ?? "465",
        smtp_user: process.env.SMTP_USER ?? "",
        smtp_pass: process.env.SMTP_PASS,
        smtp_admin_email: process.env.SMTP_FROM ?? process.env.SMTP_USER ?? "",
        smtp_sender_name: process.env.SMTP_SENDER_NAME ?? "Era AI",
      }
    : {};
  const patch = {
    ...smtp,
    // With our own SMTP, allow enough codes per hour for real customers (Supabase's default here was 2).
    ...(process.env.SMTP_PASS ? { rate_limit_email_sent: 100 } : {}),
    site_url: site,
    uri_allow_list: [...allow].join(","),
    mailer_subjects_confirmation: "Your Era AI code",
    mailer_templates_confirmation_content: CONFIRM,
    mailer_subjects_recovery: "Your Era AI reset code",
    mailer_templates_recovery_content: RECOVERY,
  };
  const res = await fetch(t.url, { method: "PATCH", headers, body: JSON.stringify(patch) });
  const body = (await res.json().catch(() => ({}))) as AuthConfig & { message?: string };
  if (!res.ok) return NextResponse.json({ ok: false, status: res.status, reason: body.message ?? "Supabase rejected the update." }, { status: 502 });
  return NextResponse.json({ ok: true, now: summary(body) });
}
