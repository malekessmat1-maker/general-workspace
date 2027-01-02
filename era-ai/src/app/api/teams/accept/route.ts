import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { onConvex } from "@/lib/backend";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { serverRpc } from "@/lib/supabase/server";
import { sha256Hex } from "@/lib/review/tokens";
import { teamError, trainingOff } from "@/lib/teams/server";

/** Accepts a team invite for the signed-in account (its email must be the invited address). */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "team-accept", 10);
  if (limited) return limited;
  if (!onConvex()) return jsonError(503, "Teams aren't available yet.");
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  let parsed;
  try {
    parsed = z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{20,64}$/).optional(), inviteId: z.string().max(64).optional() })
      .refine((x) => Boolean(x.token) !== Boolean(x.inviteId)).safeParse(await readJson(req, 500));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, "This invite link isn't valid.");
  try {
    const r = await serverRpc<{ id: string; name: string; no_training: boolean }>("server_team_accept", {
      p_user_id: account.id, p_invite_hash: parsed.data.token ? await sha256Hex(parsed.data.token) : null, p_member_id: parsed.data.inviteId ?? null,
    });
    if (r.no_training) await trainingOff([account.id]);
    return NextResponse.json({ team: r.name });
  } catch (err) {
    const e = teamError(err);
    return jsonError(e.status, e.message);
  }
}
