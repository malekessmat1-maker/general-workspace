import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Zap } from "lucide-react";
import { ApiUnlock } from "@/components/account/ApiUnlock";
import { ConnectAiApps } from "@/components/account/ConnectAiApps";
import { ClaudeSwitch } from "@/components/genesis/studio/ClaudeSwitch";
import { DeleteAccount } from "@/components/account/DeleteAccount";
import { EpochLearning } from "@/components/account/EpochLearning";
import { BrandKitPanel } from "@/components/account/BrandKitPanel";
import { MyStylePanel } from "@/components/account/MyStylePanel";
import { ConnectedAccounts } from "@/components/social/ConnectedAccounts";
import { offered as socialOffered } from "@/lib/social/server";
import { VoiceStudio } from "@/components/account/VoiceStudio";
import { OwnKeyPanel } from "@/components/account/OwnKeyPanel";
import {
  PlanPanel,
  type PanelSummary,
  type PanelWallet,
} from "@/components/account/PlanPanel";
import {
  ApiKeys,
  PasswordForm,
  ProfileForm,
  SignOutEverywhere,
} from "@/components/account/SettingsForms";
import { apiFeatureAllowed, planFeatureAllowed } from "@/lib/plan-access";
import { includedWith } from "@/lib/plan-features";
import {
  billingPlans,
  billingReady,
  getBillingSummary,
  paymentSelection,
  planActions,
  publicPlan,
  publicSummary,
} from "@/lib/billing/server";
import { upgradesFrom } from "@/lib/billing/plans";
import { CheckoutButton } from "@/components/pricing/CheckoutButton";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { findProduct, formatUsd, priority } from "@/content/pricing";
import { site } from "@/content/site";
import { getAccount } from "@/lib/account";
import { CLAUDE_PLANS, formatDisplayCredits } from "@/lib/claude/credits";
import { claudeRpc } from "@/lib/claude/server";
import { mcpEnabled } from "@/lib/api-keys";
import { cn } from "@/lib/cn";
import { epochFeaturesFor } from "@/lib/epoch/server";
import { formatDate } from "@/lib/format";
import { genesisFor } from "@/lib/genesis/manage";
import { myApiKeys, myOrders } from "@/lib/data";

export const metadata: Metadata = {
  title: "Settings",
  robots: { index: false },
};

const entryLabel: Record<string, string> = {
  grant: "Plan credits",
  charge: "VIVI job",
  project: "Studio project",
  refund: "Refund (job failed)",
  adjust: "Adjustment",
  expire: "Unused plan credits expired",
  revoke: "Payment refunded",
  epoch: "Voice or dub (Era’s engine)",
  epoch_refund: "Refund (voice or dub failed)",
  shot: "AI video shot",
  shot_refund: "Refund (AI video shot failed)",
};
const planNames: Record<string, string> = Object.fromEntries(
  CLAUDE_PLANS.map((p) => [p.id, p.name]),
);
type HistoryRow = {
  id: number;
  entry: string;
  delta_tenths: number;
  plan: string | null;
  project_ref: string | null;
  created_at: string;
};

/** The customer's VIVI credits; null (shown as "can't be read") rather than a made-up 0. */
async function readWallet(userId: string): Promise<PanelWallet | null> {
  try {
    const w = await claudeRpc<{
      balance_tenths: number;
      plan_tenths?: number;
      plan?: string | null;
      exports_today: number;
      export_limit: number;
      unlimited?: boolean;
      byok?: PanelWallet["ownKey"];
    }>("server_claude_wallet", { p_user_id: userId });
    return {
      // Display credits (lib/claude/credits.ts): 10 stored tenths = 40.
      balance: formatDisplayCredits(w.balance_tenths),
      plan: formatDisplayCredits(w.plan_tenths ?? 0),
      exportsToday: w.exports_today,
      exportLimit: w.export_limit,
      unlimited: w.unlimited ?? false,
      ownKey: {
        ...(w.byok ?? { allowed: false, saved: false, hint: null }),
        plan: w.plan ?? null,
      },
    };
  } catch {
    return null;
  }
}

export default async function SettingsPage({
  searchParams,
}: PageProps<"/settings">) {
  const account = await getAccount();
  if (!account) redirect("/login?next=/settings");
  const { tab: rawTab } = await searchParams;
  // [] without Epoch configured (no database or network call); "voice" only for customers it's on for
  const epochFeatures = await epochFeaturesFor(account);

  const tabs = [
    { id: "profile", label: "Profile" },
    { id: "billing", label: "Usage & billing" },
    { id: "security", label: "Security" },
    ...(mcpEnabled() ? [{ id: "api", label: "API & integrations" }] : []),
    ...(epochFeatures.includes("voice")
      ? [{ id: "voice", label: "Your voice" }]
      : []),
    ...(epochFeatures.includes("editing")
      ? [{ id: "brand", label: "Brand kit" }, { id: "style", label: "My style" }]
      : []),
    ...(socialOffered().length ? [{ id: "accounts", label: "Connected accounts" }] : []),
  ];
  const tab = tabs.find((t) => t.id === rawTab)?.id ?? "profile";

  const [history, orders, keys] = await Promise.all([
    tab === "billing"
      ? claudeRpc<HistoryRow[]>("server_claude_history", {
          p_user_id: account.id,
          p_limit: 50,
        }).catch(() => [] as HistoryRow[])
      : ([] as HistoryRow[]),
    tab === "billing" ? myOrders(account.id).then((data) => ({ data })) : null,
    tab === "api" ? myApiKeys(account.id).then((data) => ({ data })) : null,
  ]);

  // Connected assistants come with Sequence; creating API keys for your own code with Feature (lib/plan-features.ts).
  const [entitled, canCreateKeys] =
    tab === "api"
      ? await Promise.all([
          apiFeatureAllowed(account.id, "assistant"),
          apiFeatureAllowed(account.id, "api"),
        ])
      : [false, false];
  const plans = billingPlans();
  const ready = tab === "billing" ? await billingReady() : false;
  const summary = ready ? await getBillingSummary(account.id) : null;
  const wallet = tab === "billing" ? await readWallet(account.id) : null;

  return (
    <div className="container-era pb-24 pt-10 md:pt-14">
      <Eyebrow>Account</Eyebrow>
      <h1 className="t-h1 mt-5">Settings</h1>

      <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* min-w-0: the scrolling tab row must not widen the page on phones */}
        <nav aria-label="Settings sections" className="min-w-0 lg:col-span-3">
          <ul className="flex gap-1 overflow-x-auto border-b border-line pb-2 lg:flex-col lg:border-b-0 lg:pb-0">
            {tabs.map((t) => (
              <li key={t.id}>
                <Link
                  href={`/settings?tab=${t.id}`}
                  aria-current={t.id === tab ? "page" : undefined}
                  className={cn(
                    "relative flex min-h-11 items-center whitespace-nowrap rounded-full px-4 text-[0.9375rem] transition-colors duration-[var(--dur-fast)] lg:rounded-[var(--radius-md)]",
                    t.id === tab
                      ? "bg-accent/12 font-medium text-ink shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--accent)_45%,transparent)] lg:before:absolute lg:before:inset-y-2 lg:before:start-0 lg:before:w-[3px] lg:before:rounded-full lg:before:bg-accent"
                      : "text-muted hover:bg-surface hover:text-ink",
                  )}
                >
                  {t.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 lg:col-span-9">
          {tab === "brand" && (
            <Panel
              title="Brand kit"
              lead="Your colours, fonts and logo. Era’s editor uses them for captions and graphics in your edits."
            >
              <BrandKitPanel />
            </Panel>
          )}

          {tab === "style" && (
            <Panel
              title="My style"
              lead="Show Era a few of your finished videos and it learns how you edit: pacing, captions, zooms, sound and colour. Then pick “My style” for any new edit."
            >
              <MyStylePanel />
            </Panel>
          )}

          {tab === "accounts" && (
            <Panel
              title="Connected accounts"
              lead="Connect your channels to pick your own videos for My style and Clips, and to post finished edits straight from Era."
            >
              <ConnectedAccounts />
            </Panel>
          )}

          {tab === "profile" && (
            <Panel
              title="Profile"
              lead="How you appear on projects and receipts."
            >
              <ProfileForm name={account.name} email={account.email} />
              <EpochLearning />
              <p className="mt-10 text-sm text-muted">
                Member since {formatDate(account.createdAt)}.
              </p>
            </Panel>
          )}

          {tab === "billing" && (
            <>
              <Panel
                title="Plan & credits"
                lead="Your credits, today’s exports, and your plan."
              >
                <PlanPanel
                  ready={ready}
                  selling={Boolean(paymentSelection().provider)}
                  plans={plans.map(publicPlan)}
                  upgrades={
                    summary?.subscription?.plan_id
                      ? upgradesFrom(plans, summary.subscription.plan_id).map(
                          (p) => p.id,
                        )
                      : []
                  }
                  actions={planActions(summary?.subscription ?? null)}
                  summary={publicSummary(summary) as PanelSummary | null}
                  wallet={wallet}
                />
              </Panel>

              <Panel
                title="Your own API key"
                lead="Sequence and above: run jobs on your own AI key for no credits."
              >
                <OwnKeyPanel state={wallet?.ownKey ?? null} />
              </Panel>

              <Panel title="Priority">
                <div className="frame flex flex-col gap-4 bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="mt-1 font-display text-xl font-semibold tracking-tight">
                      {account.unlimited
                        ? "Unlimited, lifetime"
                        : account.priority
                          ? "Priority is active"
                          : "Standard queue"}
                    </p>
                    {!account.unlimited && (
                      <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
                        <Zap
                          className="size-3.5 text-accent-ink"
                          fill="currentColor"
                          aria-hidden
                        />
                        {account.priority
                          ? "Your jobs connect to our servers first."
                          : `Add Priority for ${formatUsd(priority.priceCents)}, once — about half the wait on every job.`}
                      </p>
                    )}
                  </div>
                  {!account.unlimited && !account.priority && (
                    <CheckoutButton
                      product="priority"
                      label={`Add Priority — ${formatUsd(priority.priceCents)}`}
                      variant="ink"
                      className="sm:w-56"
                    />
                  )}
                </div>
              </Panel>

              <Panel title="Credit history">
                <Table
                  head={["Date", "Activity", "Reference", "Credits"]}
                  rows={history.map((l) => [
                    formatDate(l.created_at),
                    entryLabel[l.entry] ?? l.entry,
                    <span key="r" className="font-mono text-xs">
                      {l.project_ref ??
                        (l.plan ? (planNames[l.plan] ?? l.plan) : "—")}
                    </span>,
                    <span
                      key="d"
                      className={cn(
                        "font-mono",
                        l.delta_tenths > 0 ? "text-success" : "",
                      )}
                    >
                      {l.delta_tenths > 0 ? "+" : ""}
                      {formatDisplayCredits(l.delta_tenths)}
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
                    findProduct(o.product_id as string)?.name ??
                      (o.product_id as string),
                    o.amount_total != null
                      ? formatUsd(o.amount_total as number)
                      : "—",
                  ])}
                  empty="No purchases yet. You get an emailed receipt for every payment."
                />
              </Panel>
            </>
          )}

          {tab === "security" && (
            <>
              <Panel
                title="Password"
                lead="Change the password you use to log in."
              >
                <PasswordForm />
              </Panel>
              <Panel
                title="Sessions"
                lead="Signed in somewhere you don’t recognise? End every session at once."
              >
                <SignOutEverywhere />
              </Panel>
              {genesisFor(account) ? (
                <Panel title="Who reads your messages in the editor" lead="Whether an outside AI model may help the editor understand what you type in its chat.">
                  <ClaudeSwitch />
                </Panel>
              ) : null}
              {genesisFor(account) ? (
                <Panel title="Delete account">
                  <DeleteAccount />
                </Panel>
              ) : (
                <Panel
                  title="Delete account"
                  lead="We’ll remove your account, projects and uploaded footage."
                >
                  <a
                    className="text-sm font-medium text-danger underline underline-offset-4"
                    href={`mailto:${site.contactEmail}?subject=${encodeURIComponent("Delete my Era AI account")}&body=${encodeURIComponent(`Please delete the account for ${account.email}.`)}`}
                  >
                    Request account deletion
                  </a>
                </Panel>
              )}
            </>
          )}

          {tab === "voice" && (
            <Panel
              title="Your voice"
              lead="Clone your own voice to speak and dub your videos in other languages."
            >
              {(await planFeatureAllowed(account, "voice")) ? (
                <VoiceStudio
                  languagesAvailable={epochFeatures.includes("languages")}
                />
              ) : (
                <p className="text-sm text-ink-2">
                  {includedWith("voice")}{" "}
                  <Link
                    href="/pricing"
                    className="font-medium underline underline-offset-4"
                  >
                    See plans
                  </Link>
                </p>
              )}
            </Panel>
          )}

          {tab === "api" && (
            <>
              <Panel
                title="API & integrations"
                lead="Keys and connected apps act as your account and spend your credits — keep keys secret."
              >
                {entitled ? (
                  <ApiKeys
                    canCreate={canCreateKeys}
                    keys={
                      (keys?.data ?? []) as {
                        id: string;
                        name: string;
                        prefix: string;
                        created_at: string;
                        last_used_at: string | null;
                      }[]
                    }
                  />
                ) : (
                  <ApiUnlock />
                )}
              </Panel>
              <Panel
                title="Connect to AI apps"
                lead="Use Era from ChatGPT, Cursor and other AI apps: they can import footage, edit, render and hand you the video."
              >
                <ConnectAiApps compact />
                <p className="mt-6 text-sm text-ink-2">
                  The REST API and more apps are in the{" "}
                  <Link
                    href="/developers"
                    className="font-medium underline underline-offset-4"
                  >
                    developer guide
                  </Link>
                  .
                </p>
              </Panel>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Panel({
  title,
  lead,
  children,
}: {
  title: string;
  lead?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-[var(--radius-lg)] border border-line bg-surface p-5 sm:p-7 [&+&]:mt-6">
      <h2 className="t-h3">{title}</h2>
      {lead && <p className="mt-2 max-w-xl text-ink-2">{lead}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

function Table({
  head,
  rows,
  empty,
}: {
  head: string[];
  rows: React.ReactNode[][];
  empty: string;
}) {
  if (!rows.length) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[32rem] text-start text-sm">
        <thead>
          <tr className="border-b border-line-strong">
            {head.map((h, i) => (
              <th
                key={h}
                scope="col"
                className={cn(
                  "t-label py-3 font-normal text-muted",
                  i === head.length - 1 && "text-end",
                )}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-line">
              {r.map((c, j) => (
                <td
                  key={j}
                  className={cn("py-3", j === r.length - 1 && "text-end")}
                >
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
