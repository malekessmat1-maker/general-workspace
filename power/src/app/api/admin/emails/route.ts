import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/server/auth";
import { handle, HttpError } from "@/lib/server/http";
import { setSetting } from "@/lib/server/notify";
import { clearGmailCache, gmailStatus, sendEmail } from "@/lib/server/email";
import { testEmail } from "@/lib/server/emailTemplates";

const Body = z.union([
  z.object({ clientId: z.string().trim().max(200), clientSecret: z.string().trim().max(200) }),
  z.object({ disconnect: z.literal(true) }),
  z.object({ smtpUser: z.string().trim().toLowerCase().email(), smtpPass: z.string().max(64) }),
  z.object({ testTo: z.string().trim().email() }),
]);

/** Admin: Google OAuth client (sign-in + Gmail), disconnect Gmail, send a test email. */
export const POST = handle(async (req: Request) => {
  await requireUser(["admin"]);
  const body = Body.parse(await req.json());
  if ("clientId" in body) {
    if (!/\.apps\.googleusercontent\.com$/.test(body.clientId)) throw new HttpError(400, "The client ID ends with .apps.googleusercontent.com — copy it from Google Cloud → Credentials.");
    if (body.clientSecret.length < 10) throw new HttpError(400, "Paste the client secret too.");
    await setSetting("google_client_id", body.clientId);
    await setSetting("google_client_secret", body.clientSecret);
    clearGmailCache();
    return NextResponse.json({ ok: true });
  }
  if ("smtpUser" in body) {
    const pass = body.smtpPass.replace(/\s+/g, "");
    if (pass && !/^[a-z]{16}$/i.test(pass)) throw new HttpError(400, "An app password is 16 letters (e.g. abcd efgh ijkl mnop).");
    await setSetting("smtp_user", pass ? body.smtpUser : null);
    await setSetting("smtp_pass", pass || null);
    return NextResponse.json({ ok: true });
  }
  if ("disconnect" in body) {
    await setSetting("smtp_pass", null);
    await setSetting("gmail_refresh_token", null);
    clearGmailCache();
    return NextResponse.json({ ok: true });
  }
  if (!(await gmailStatus()).connected) throw new HttpError(400, "Connect Gmail first.");
  const site = (process.env.NEXT_PUBLIC_SITE_URL || "https://powerstudios.online").replace(/\/$/, "");
  const r = await sendEmail({ ...testEmail(site), to: body.testTo, kind: "test" });
  if (!r.ok) throw new HttpError(502, `Not sent: ${r.error}`);
  return NextResponse.json({ ok: true });
});
