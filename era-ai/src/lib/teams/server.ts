import "server-only";
import { createEpochClient } from "@/lib/epoch/client";
import { EPOCH_TRAINING_TERMS } from "@/lib/epoch/planner";
import { epochConfig } from "@/lib/epoch/server";
import { serverRpc } from "@/lib/supabase/server";
import { readRules, type BrandRules } from "./brand-rules";

/** Teams on the server (convex/rpc/teams.ts through the gateway). */

export type TeamMember = { id: string; role: "owner" | "editor" | "reviewer"; status: "invited" | "active"; name: string | null; email: string | null; joined_at: string | null; invite_expires: string | null; is_owner: boolean; is_me: boolean };
export type Team = { id: string; name: string; role: "owner" | "editor" | "reviewer"; no_training: boolean; brand_kit: unknown; brand_rules: unknown; created_at: string; members: TeamMember[] };
export type TeamState = { current: Team | null; teams: { id: string; name: string; role: string }[]; invites: { id: string; team: string; role: string }[]; owns_team: boolean };

export function teamState(userId: string) {
  return serverRpc<TeamState>("server_team_get", { p_user_id: userId });
}

/** The rules that apply to this account's renders (its current team's), or null. Never throws. */
export async function rulesFor(userId: string): Promise<{ team: string; rules: BrandRules; brandKit: unknown } | null> {
  try {
    const r = await serverRpc<{ team: string; rules: unknown; brand_kit: unknown } | null>("server_team_rules_for", { p_user_id: userId });
    const rules = r ? readRules(r.rules) : null;
    return r && rules ? { team: r.team, rules, brandKit: r.brand_kit } : null;
  } catch {
    return null;
  }
}

/** Whether a team this account is on promises its footage is never used for training. Fails closed (true) on error. */
export async function trainingLocked(userId: string): Promise<boolean> {
  try {
    return Boolean(await serverRpc<boolean>("server_team_training_locked", { p_user_id: userId }));
  } catch {
    return true;
  }
}

/** Switches the training choice off for these accounts (what was kept is deleted by Epoch). Best effort, logged. */
export async function trainingOff(userIds: readonly string[]): Promise<number> {
  const cfg = epochConfig();
  if (!cfg) return 0;
  const c = createEpochClient({ url: cfg.url, token: cfg.token, timeoutMs: 10_000 });
  let done = 0;
  for (const id of userIds) {
    try {
      await c.setTraining(id, false, EPOCH_TRAINING_TERMS);
      done++;
    } catch (err) {
      console.error("[teams] couldn't switch training off for a member:", (err as Error).message);
    }
  }
  return done;
}

/** A gateway error's message without the "<fn>: " prefix, for showing to the customer when it's one of ours. */
export function teamError(err: unknown): { status: number; message: string } {
  const msg = (err as Error).message.replace(/^server_team_\w+: /, "");
  if (/forbidden/.test(msg)) return { status: 403, message: "Only the team's owner (or an editor) can do that." };
  if (/not found|unknown user/.test(msg)) return { status: 404, message: "That wasn't found." };
  if (/^(You already|Give the team|That email|They're already|A team can|Only the team owner|This invite|The owner|Type the team|This team)/.test(msg)) return { status: 400, message: msg };
  console.error("[teams] failed:", msg);
  return { status: 500, message: "That didn't work. Please try again." };
}
