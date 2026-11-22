import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { onConvex } from "@/lib/backend";
import { sendEmail } from "@/lib/email";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { siteUrl } from "@/lib/site";
import { serverRpc } from "@/lib/supabase/server";
import { randomId, sha256Hex } from "@/lib/review/tokens";
import { teamError } from "@/lib/teams/server";

const INVITE_DAYS = 14;

/** Invites someone by email (owner: editors and reviewers; editors: reviewers). The link works once, for 14 days. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "team-invite", 20);
  if (limited) return limited;
  if (!onConvex()) return jsonError(503, "Teams aren't available yet.");
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  let parsed;
  try {
    parsed = z.object({ workspaceId: z.string().max(64), email: z.string().trim().email().max(254), role: z.enum(["editor", "reviewer"]) }).safeParse(await readJson(req, 1_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, "Enter an email address and a role.");
  const token = randomId(24);
  try {
    const r = await serverRpc<{ team: string; inviter: string }>("server_team_invite", {
      p_user_id: account.id, p_workspace_id: parsed.data.workspaceId, p_email: parsed.data.email, p_role: parsed.data.role,
      p_invite_hash: await sha256Hex(token), p_expires_at: new Date(Date.now() + INVITE_DAYS * 86_400_000).toISOString(),
    });
    const url = `${siteUrl().replace(/\/$/, "")}/team/join?token=${token}`;
    const sent = await sendEmail(
      parsed.data.email,
      `${r.inviter} invited you to ${r.team} on Era AI`,
      [`${r.inviter} invited you to join ${r.team} on Era AI as ${parsed.data.role === "editor" ? "an editor" : "a reviewer"}.`, "", `Accept the invite: ${url}`,
        "", `The link works for ${INVITE_DAYS} days. Log in (or sign up) with this email address to accept it.`, "", "— Era AI"].join("\n"),
    ).catch(() => false);
    // Without email the inviter can copy the link and send it themselves.
    return NextResponse.json({ ok: true, emailed: sent, url: sent ? undefined : url }, { status: 201 });
  } catch (err) {
    const e = teamError(err);
    return jsonError(e.status, e.message);
  }
}
