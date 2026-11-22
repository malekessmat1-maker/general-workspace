import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { onConvex } from "@/lib/backend";
import { brandKit } from "@/lib/epoch/server";
import { parseBrandKit } from "@/lib/epoch/editing";
import { jsonError, readJson, sameOrigin } from "@/lib/http";
import { serverRpc } from "@/lib/supabase/server";
import { brandRulesSchema } from "@/lib/teams/brand-rules";
import { teamError, teamState } from "@/lib/teams/server";

/**
 * The team's brand kit and rules (owner or editor). `useMyKit` copies the saver's own brand kit (colours, fonts and
 * logo) to the team; `rules` replaces the rules (null clears them).
 */
export async function PUT(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  if (!onConvex()) return jsonError(503, "Teams aren't available yet.");
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  let parsed;
  try {
    parsed = z.object({ workspaceId: z.string().max(64), useMyKit: z.boolean().optional(), rules: brandRulesSchema.nullable().optional() }).safeParse(await readJson(req, 40_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Those rules couldn't be read.");
  try {
    const state = await teamState(account.id);
    const team = state.current?.id === parsed.data.workspaceId ? state.current : null;
    if (!team) return jsonError(404, "That team wasn't found.");
    const kit = parsed.data.useMyKit ? parseBrandKit(await brandKit(account.id).catch(() => null)) : parseBrandKit(team.brand_kit);
    if (parsed.data.useMyKit && !kit) return jsonError(400, "Save your brand kit in Settings first.");
    const rules = parsed.data.rules === undefined ? team.brand_rules ?? null : parsed.data.rules;
    await serverRpc("server_team_brand", { p_user_id: account.id, p_workspace_id: team.id, p_brand_kit: kit, p_brand_rules: rules });
    return NextResponse.json({ ok: true, brandKit: kit, rules });
  } catch (err) {
    const e = teamError(err);
    return jsonError(e.status, e.message);
  }
}
