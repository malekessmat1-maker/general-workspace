import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { CLAUDE_PLANS, CREDIT_TENTHS, DAILY_EXPORT_LIMIT, FREE_REVISIONS_PER_EXPORT, formatCredits } from "@/lib/claude/credits";
import { claudeRpc } from "@/lib/claude/server";
import { notInstalled } from "@/lib/claude/supabase-store";
import { jsonError } from "@/lib/http";

/** The customer's Claude credits, today's exports, and what things cost. A balance that can't be read is a 503, never 0. */
export async function GET() {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  try {
    const w = await claudeRpc<{ balance_tenths: number; exports_today: number; export_limit: number }>("server_claude_wallet", { p_user_id: account.id });
    return NextResponse.json(
      {
        balance: formatCredits(w.balance_tenths),
        exportsToday: w.exports_today,
        exportLimit: w.export_limit ?? DAILY_EXPORT_LIMIT,
        prices: {
          export: formatCredits(CREDIT_TENTHS.export),
          opusExport: formatCredits(CREDIT_TENTHS.opusExport),
          revision: formatCredits(CREDIT_TENTHS.revision),
          freeRevisionsPerExport: FREE_REVISIONS_PER_EXPORT,
          analysis: formatCredits(CREDIT_TENTHS.analysis),
        },
        plans: CLAUDE_PLANS.map((p) => ({ id: p.id, name: p.name, priceUsd: p.priceUsd, billing: p.billing, credits: formatCredits(p.creditsTenths) })),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (err) {
    if (notInstalled(err)) return jsonError(503, "Editing with VIVI isn't set up yet.", { code: "not_installed" });
    return jsonError(503, "Your credits can't be read right now.", { code: "unavailable" });
  }
}
