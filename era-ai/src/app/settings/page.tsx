import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Infinity as InfinityIcon, Zap } from "lucide-react";
import { ApiUnlock } from "@/components/account/ApiUnlock";
import { PlanPanel, type PanelSummary, type PanelWallet } from "@/components/account/PlanPanel";
import { ApiKeys, PasswordForm, ProfileForm, SignOutEverywhere } from "@/components/account/SettingsForms";
import { apiEntitled } from "@/lib/api-auth";
import { billingPlans, billingReady, getBillingSummary, paymentSelection, planActions, publicPlan, publicSummary } from "@/lib/billing/server";
import { upgradesFrom } from "@/lib/billing/plans";
import { CheckoutButton } from "@/components/pricing/CheckoutButton";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { findProduct, formatUsd, priority } from "@/content/pricing";
import { site } from "@/content/site";
import { getAccount } from "@/lib/account";
import { formatCredits } from "@/lib/claude/credits";
import { claudeRpc } from "@/lib/claude/server";
import { mcpEnabled } from "@/lib/api-keys";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Settings", robots: { index: false } };

const reasonLabel: Record<string, string> = {
  signup_bonus: "Free plan credits",
  purchase: "Credit purchase",
  project: "Project",
  refund: "Refund",
  adjustment: "Adjustment",
};

/** The customer's VIVI credits; null (shown as "can't be read") rather than a made-up 0. */
async function readWallet(userId: string): Promise<PanelWallet | null> {
  try {
    const w = await claudeRpc<{ balance_tenths: number; plan_tenths?: number; exports_today: number; export_limit: number }>("server_claude_wallet", { p_user_id: userId });
    return { balance: formatCredits(w.balance_tenths), plan: formatCredits(w.plan_tenths ?? 0), exportsToday: w.exports_today, exportLimit: w.export_limit };
  } catch {
    return null;
  }
}

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const account = await getAccount();
  if (!account) redirect("/login?next=/settings");
  const { tab: rawTab } = await searchParams;

  const tabs = [
    { id: "profile", label: "Profile" },
    { id: "billing", label: "Usage & billing" },
    { id: "security", label: "Security" },
    ...(mcpEnabled() ? [{ id: "api", label: "API & integrations" }] : []),
  ];
  const tab = tabs.find((t) => t.id === rawTab)?.id ?? "profile";

  const supabase = await supabaseServer();
  const [ledger, orders, keys, usage] = await Promise.all([
    tab === "billing"
      ? supabase.from("credit_ledger").select("id, delta, reason, ref, note, created_at").eq("user_id", account.id).order("created_at", { ascending: false }).limit(50)
      : null,
    tab === "billing" ? supabase.from("orders").select("session_id, product_id, amount_total, currency, created_at").eq("user_id", account.id).order("created_at", { ascending: false }) : null,
    tab === "api" ? supabase.from("api_keys").select("id, name, prefix, created_at, last_used_at").eq("user_id", account.id).is("revoked_at", null).order("created_at", { ascending: false }) : null,
    tab === "billing" ? supabase.from("projects").select("credits, created_at").eq("user_id", account.id) : null,
  ]);

  const entitled = tab === "api" ? await apiEntitled(account.id) : false;
  const plans = billingPlans();
  const ready = tab === "billing" ? await billingReady() : false;
  const summary = ready ? await getBillingSummary(account.id) : null;
  const wallet = tab === "billing" ? await readWallet(account.id) : null;
  const spent = (usage?.data ?? []).reduce((n, p) => n + (p.credits as number), 0);
  const projectCount = usage?.data?.length ?? 0;

  return (
    <div className="container-era pb-24 pt-10 md:pt-14">
      <Eyebrow>Account</Eyebrow>
      <h1 className="t-h1 mt-5">Settings</h1>

      <div className="mt-10 grid gap-10 lg:grid-cols-12">
        <nav aria-label="Settings sections" className="lg:col-span-3">
          <ul className="flex gap-1 overflow-x-auto border-b border-line pb-2 lg:flex-col lg:border-b-0 lg:pb-0">
            {tabs.map((t) => (
              <li key={t.id}>
                <Link
                  href={`/settings?tab=${t.id}`}
                  aria-current={t.id === tab ? "page" : undefined}
                  className={cn("block whitespace-nowrap rounded-full px-4 py-2.5 text-[0.9375rem] lg:rounded-[var(--radius-sm)]", t.id === tab ? "bg-ink text-bg" : "text-muted hover:bg-surface hover:text-ink")}
                >
                  {t.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 lg:col-span-9">
          {tab === "profile" && (
            <Panel title="Profile" lead="How you appear on projects and receipts.">
              <ProfileForm name={account.name} email={account.email} />
              <p className="mt-10 text-sm text-muted">Member since {formatDate(account.createdAt)}.</p>
            </Panel>
          )}

          {tab === "billing" && (
            <>
              <Panel title="Plan & credits" lead="Your credits, today’s exports, and your plan.">
                <PlanPanel
                  ready={ready}
                  selling={Boolean(paymentSelection().provider)}
                  plans={plans.map(publicPlan)}
                  upgrades={summary?.subscription?.plan_id ? upgradesFrom(plans, summary.subscription.plan_id).map((p) => p.id) : []}
                  actions={planActions(summary?.subscription ?? null)}
                  summary={publicSummary(summary) as PanelSummary | null}
                  wallet={wallet}
                />
              </Panel>

              <Panel title="Studio credits" lead="Credits from earlier packs and your sign-up bonus, used for projects our team produces. Packs are no longer sold.">
                <div className="grid gap-4 sm:grid-cols-3">
                  <Stat label="Credit balance" value={account.unlimited ? <InfinityIcon className="size-9" aria-label="Unlimited" /> : account.balance.toLocaleString("en-US")} />
                  <Stat label="Credits used" value={spent.toLocaleString("en-US")} />
                  <Stat label="Projects" value={projectCount} />
                </div>
                <div className="frame mt-6 flex flex-col gap-4 bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="t-label text-muted">Plan</p>
                    <p className="mt-2 font-display text-xl font-semibold tracking-tight">
                      {account.unlimited ? "Admin — unlimited, lifetime" : account.priority ? "Pay as you go + Priority" : "Pay as you go"}
                    </p>
                    {!account.unlimited && (
                      <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
                        <Zap className="size-3.5 text-accent-ink" fill="currentColor" aria-hidden />
                        {account.priority ? "Priority is active: your jobs connect to our servers first." : `Add Priority for ${formatUsd(priority.priceCents)}, once — about half the wait on every job.`}
                      </p>
                    )}
                  </div>
                  {!account.unlimited && !account.priority && <CheckoutButton product="priority" label={`Add Priority — ${formatUsd(priority.priceCents)}`} variant="ink" className="sm:w-56" />}
                </div>
              </Panel>

              <Panel title="Credit history">
                <Table
                  head={["Date", "Activity", "Reference", "Credits"]}
                  rows={(ledger?.data ?? []).map((l) => [
                    formatDate(l.created_at as string),
                    (l.note as string) && l.reason !== "signup_bonus" ? `${reasonLabel[l.reason as string]} · ${l.note}` : reasonLabel[l.reason as string],
                    <span key="r" className="font-mono text-xs">{l.reason === "project" ? l.ref : l.reason === "purchase" ? "Payment" : "—"}</span>,
                    <span key="d" className={cn("font-mono", (l.delta as number) > 0 ? "text-success" : "")}>
                      {(l.delta as number) > 0 ? "+" : ""}
                      {l.delta as number}
                    </span>,
                  ])}
                  empty="No activity yet."
                />
              </Panel>

              <Panel title="Receipts">
                <Table
                  head={["Date", "Purchase", "Amount"]}
                  rows={(orders?.data ?? []).map((o) => [
                    formatDate(o.created_at as string),
                    findProduct(o.product_id as string)?.name ?? (o.product_id as string),
                    o.amount_total != null ? formatUsd(o.amount_total as number) : "—",
                  ])}
                  empty="No purchases yet. You get an emailed receipt for every payment."
                />
              </Panel>
            </>
          )}

          {tab === "security" && (
            <>
              <Panel title="Password" lead="Change the password you use to log in.">
                <PasswordForm />
              </Panel>
              <Panel title="Sessions" lead="Signed in somewhere you don’t recognise? End every session at once.">
                <SignOutEverywhere />
              </Panel>
              <Panel title="Delete account" lead="We’ll remove your account, projects and uploaded footage.">
                <a className="text-sm font-medium text-danger underline underline-offset-4" href={`mailto:${site.contactEmail}?subject=${encodeURIComponent("Delete my Era AI account")}&body=${encodeURIComponent(`Please delete the account for ${account.email}.`)}`}>
                  Request account deletion
                </a>
              </Panel>
            </>
          )}

          {tab === "api" && (
            <Panel title="API & integrations" lead="Keys and connected apps act as your account and spend your credits — keep keys secret.">
              {entitled ? (
                <ApiKeys keys={(keys?.data ?? []) as { id: string; name: string; prefix: string; created_at: string; last_used_at: string | null }[]} />
              ) : (
                <ApiUnlock />
              )}
              <p className="mt-8 text-sm text-ink-2">
                Connect Claude, ChatGPT, Cursor and more, or use the REST API — see the{" "}
                <Link href="/developers" className="font-medium underline underline-offset-4">setup guide</Link>. Apps you connect by signing in appear in the list above; revoke one to disconnect it.
              </p>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}

function Panel({ title, lead, children }: { title: string; lead?: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-line pb-10 [&+&]:mt-10">
      <h2 className="t-h3">{title}</h2>
      {lead && <p className="mt-2 max-w-xl text-ink-2">{lead}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="frame p-5">
      <p className="t-label text-muted">{label}</p>
      <p className="mt-3 font-display text-4xl font-semibold tracking-[-0.03em]">{value}</p>
    </div>
  );
}

function Table({ head, rows, empty }: { head: string[]; rows: React.ReactNode[][]; empty: string }) {
  if (!rows.length) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[32rem] text-left text-sm">
        <thead>
          <tr className="border-b border-line-strong">
            {head.map((h, i) => (
              <th key={h} scope="col" className={cn("t-label py-3 font-normal text-muted", i === head.length - 1 && "text-right")}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-line">
              {r.map((c, j) => (
                <td key={j} className={cn("py-3", j === r.length - 1 && "text-right")}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
