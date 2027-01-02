import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { CLAUDE_PLANS, CREDIT_TENTHS, FREE_REVISIONS_PER_EXPORT, NO_PLAN_EXPORT_LIMIT, displayCredits } from "@/lib/claude/credits";
import { claudeRpc } from "@/lib/claude/server";
import { notInstalled } from "@/lib/claude/supabase-store";
import { jsonError } from "@/lib/http";

/**
 * The web app's own wallet route. Every number is in display credits (lib/claude/credits.ts: 10 stored tenths = 40),
 * as the customer sees them; the stored units never leave the server here.
 *
 * The customer's credits, today's exports, and what things cost. A balance that can't be read is a 503, never 0. */
export async function GET() {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  try {
    const w = await claudeRpc<{ balance_tenths: number; exports_today: number; export_limit: number; unlimited?: boolean; plan?: string | null; byok?: { allowed: boolean; saved: boolean; hint: string | null } }>("server_claude_wallet", { p_user_id: account.id });
    return NextResponse.json(
      {
        balance: displayCredits(w.balance_tenths),
        exportsToday: w.exports_today,
        exportLimit: w.export_limit ?? NO_PLAN_EXPORT_LIMIT,
        unlimited: w.unlimited ?? false,
        plan: w.plan ?? null,
        ownKey: w.byok ?? { allowed: false, saved: false, hint: null },
        prices: {
          export: displayCredits(CREDIT_TENTHS.export),
          opusExport: displayCredits(CREDIT_TENTHS.opusExport),
          revision: displayCredits(CREDIT_TENTHS.revision),
          freeRevisionsPerExport: FREE_REVISIONS_PER_EXPORT,
          analysis: displayCredits(CREDIT_TENTHS.analysis),
        },
        plans: CLAUDE_PLANS.map((p) => ({ id: p.id, name: p.name, priceUsd: p.priceUsd, billing: p.billing, credits: displayCredits(p.creditsTenths), exportsPerDay: p.exportsPerDay, ownKey: p.byok })),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (err) {
    if (notInstalled(err)) return jsonError(503, "Editing with VIVI isn't set up yet.", { code: "not_installed" });
    return jsonError(503, "Your credits can't be read right now.", { code: "unavailable" });
  }
}
