import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminClaude, type ClaudeOverview, type CostPerExport } from "@/components/account/AdminClaude";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { getAccount } from "@/lib/account";
import { claudeHealth, claudeRpc } from "@/lib/claude/server";

export const metadata: Metadata = { title: "Admin · Claude", robots: { index: false } };

export default async function AdminClaudePage() {
  const account = await getAccount();
  if (!account?.isAdmin) notFound();
  const health = claudeHealth();
  const [overview, costs] = await Promise.all([
    claudeRpc<ClaudeOverview>("server_claude_admin_overview", { p_limit: 50 }).catch(() => null),
    // Needs 20261022120000_claude_cost.sql; until then the section says so.
    claudeRpc<CostPerExport>("server_claude_cost_per_export", {}).catch(() => null),
  ]);
  return (
    <div className="container-era pb-24 pt-10 md:pt-14">
      <Eyebrow>Admin</Eyebrow>
      <h1 className="t-h1 mt-5">Claude</h1>
      <p className="t-lead mt-4">
        Mode: {health.mode === "live" ? `live · ${health.baseURL}` : health.mode === "mock" ? "mock (MOCK_CLAUDE=true, nothing is sent or spent)" : `off (${health.reason})`}.{" "}
        <Link href="/admin" className="underline">Back to the production queue</Link>
      </p>
      {overview ? (
        <AdminClaude overview={overview} costs={costs} />
      ) : (
        <p className="frame mt-8 bg-surface p-5 text-sm text-muted">The Claude tables aren’t installed yet: apply supabase/migrations/20261019120000_claude_studio.sql.</p>
      )}
    </div>
  );
}
