import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { byokSecret, encryptKey, isAnthropicKey, keyHint } from "@/lib/claude/byok";
import { createLiveClaude } from "@/lib/claude/client";
import { claudeConfig } from "@/lib/claude/config";
import { HAIKU } from "@/lib/claude/models";
import { claudeRpc } from "@/lib/claude/server";
import { notInstalled } from "@/lib/claude/supabase-store";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { currentPlan } from "@/lib/plan-access";

const bodySchema = z.object({ key: z.string().trim().max(300) });

// Mirrors convex/rpc/claude.ts's `byokPlan` (the RPC's own, authoritative check). Checking the plan
// here first (part-A finding 3) means a free account's candidate keys are never sent to Anthropic at
// all — before this, any signed-in account (regardless of plan) could use this route to test arbitrary
// keys against Anthropic's API (a validity oracle for stolen keys, and wasted Era's own outbound quota),
// since the plan was only checked afterwards, inside server_claude_byok_save.
const BYOK_PLANS = new Set(["sequence", "feature", "studio"]);

/** Saves the customer's own Anthropic key (Sequence and up). It is checked with Anthropic, then stored encrypted. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "claude-byok", 5);
  if (limited) return limited;
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const secret = byokSecret();
  if (!secret) return jsonError(503, "Using your own key isn't switched on yet.", { code: "off" });
  if (!account.isAdmin && !account.unlimited && !BYOK_PLANS.has((await currentPlan(account.id)) ?? "")) {
    return jsonError(403, "Your own key is included with Sequence and above.", { code: "plan_required" });
  }
  let parsed;
  try {
    parsed = bodySchema.safeParse(await readJson(req, 2_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success || !isAnthropicKey(parsed.data.key)) return jsonError(400, "That doesn't look like a supported AI key (it starts with sk-ant-).");
  const key = parsed.data.key;
  // A token count is free and proves the key works, without spending anything on it.
  if (claudeConfig().mode !== "mock") {
    try {
      await createLiveClaude(key, undefined).countTokens({ model: HAIKU, max_tokens: 1, messages: [{ role: "user", content: "hi" }] });
    } catch {
      return jsonError(400, "Your AI provider didn't accept that key. Check it and try again.", { code: "key_rejected" });
    }
  }
  try {
    const r = await claudeRpc<{ ok: boolean; code?: string; hint?: string }>("server_claude_byok_save", {
      p_user_id: account.id, p_ciphertext: encryptKey(key, secret, account.id), p_hint: keyHint(key),
    });
    if (!r.ok) return jsonError(403, "Your own key is included with Sequence and above.", { code: r.code ?? "plan_required" });
    return NextResponse.json({ ok: true, hint: r.hint });
  } catch (err) {
    if (notInstalled(err)) return jsonError(503, "Using your own key isn't set up yet.", { code: "not_installed" });
    return jsonError(503, "Your key couldn't be saved right now.");
  }
}

/** Removes the saved key; jobs go back to using credits. */
export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  try {
    await claudeRpc("server_claude_byok_delete", { p_user_id: account.id });
    return NextResponse.json({ ok: true });
  } catch {
    return jsonError(503, "Your key couldn't be removed right now.");
  }
}
