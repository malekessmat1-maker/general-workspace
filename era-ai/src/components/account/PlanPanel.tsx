"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertTriangle, Loader2, PauseCircle } from "lucide-react";
import { PlanButton } from "@/components/pricing/PlanButton";
import { Button } from "@/components/ui/Button";
import { formatUsd, videosPerPack } from "@/content/pricing";
import { displayCreditsFromStored } from "@/lib/claude/credits";
import { cn } from "@/lib/cn";
import type { OwnKeyState } from "./OwnKeyPanel";

export type PanelPlan = { id: string; name: string; priceCents: number | null; interval: "month" | "year" | null; credits: number | null; ready: boolean };
/** The customer's VIVI credits (the Claude wallet), already formatted; null when they can't be read. */
/** balance and plan are display credits, already formatted ("2,560"). */
export type PanelWallet = { balance: string; plan: string; exportsToday: number; exportLimit: number; ownKey: OwnKeyState; unlimited?: boolean };
type Balance = { remaining: number; reserved: number; available: number; shortfall: number };
export type PanelSummary = {
  generation: Balance;
  export: Balance;
  frozen: boolean;
  frozen_reason: string | null;
  submissions_blocked: boolean;
  subscription: {
    plan_id: string | null;
    status: string;
    current_period_end: string | null;
    cancel_at_period_end: boolean;
    ended_at: string | null;
    payment_method_status: "present" | "missing" | "unknown";
    last_payment_failed_at: string | null;
  } | null;
};
/** What the customer can do with their plan right now (decided on the server). */
export type PanelActions = { subscribe: boolean; upgrade: boolean; cancel: boolean; manage: boolean; manageKind?: "portal" | "update_card" };

const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }) : "—");

/** Customer words for a subscription's status. */
const SUB_STATUS: Record<string, string> = {
  incomplete: "first payment pending",
  trialing: "trial",
  active: "active",
  past_due: "payment due",
  unpaid: "unpaid",
  paused: "paused",
  canceled: "ended",
  expired: "didn’t start",
};

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "danger" }) {
  return (
    <div className={cn("frame p-5", tone === "danger" && "border-danger")}>
      <p className="t-label text-muted">{label}</p>
      <p className={cn("mt-3 font-display text-3xl font-semibold tracking-[-0.03em]", tone === "danger" && "text-danger")}>{value}</p>
      {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
    </div>
  );
}

async function post(url: string, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { res, data };
}

export function PlanPanel({
  ready,
  selling,
  plans,
  upgrades,
  actions,
  summary,
  wallet,
}: {
  ready: boolean;
  /** A payment provider is selected, so plans can be bought. */
  selling: boolean;
  plans: PanelPlan[];
  upgrades: string[];
  actions: PanelActions;
  summary: PanelSummary | null;
  wallet: PanelWallet | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const readyPlans = selling ? plans.filter((p) => p.ready) : [];
  const sub = summary?.subscription ?? null;
  const planName = (id: string | null) => plans.find((p) => p.id === id)?.name ?? "Your plan";

  async function portal() {
    setBusy("portal");
    const { res, data } = await post("/api/billing/portal", {});
    setBusy(null);
    if (res.ok && typeof data.url === "string") window.location.assign(data.url);
    else setMessage(String(data.error ?? "We couldn't open your billing page."));
  }

  async function cancel() {
    const until = sub?.current_period_end ? ` You keep it until ${date(sub.current_period_end)}.` : "";
    if (!confirm(`Cancel your plan? It won’t renew and won’t be charged again.${until}`)) return;
    setBusy("cancel");
    setMessage(null);
    const { res, data } = await post("/api/billing/cancel", {});
    setBusy(null);
    if (res.ok) {
      setMessage("Cancellation requested. Your plan’s end date shows here once the payment provider confirms it.");
      router.refresh();
    } else {
      setMessage(String(data.error ?? "We couldn't cancel just now. Please try again."));
    }
  }

  if (!ready) {
    return (
      <div className="frame bg-surface p-5">
        <p className="font-medium">Plans aren’t open yet.</p>
        <p className="mt-1 text-sm text-ink-2">
          Credit packs are no longer sold. Your current credits keep working, and plans will appear here as soon as they open. <Link href="/pricing" className="underline underline-offset-4">How plans work</Link>
        </p>
      </div>
    );
  }

  const g = summary?.generation ?? { remaining: 0, reserved: 0, available: 0, shortfall: 0 };
  return (
    <div className="grid gap-6">
      {summary?.frozen && (
        <p role="alert" className="frame flex items-start gap-3 border-danger bg-surface p-4 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
          <span>
            <strong className="font-medium">New paid work is paused on your account.</strong> {summary.frozen_reason} Your projects and downloads are unaffected. We’ll be in touch — or email us.
          </span>
        </p>
      )}
      {summary?.submissions_blocked && !summary.frozen && (
        <p role="status" className="frame flex items-start gap-3 bg-surface p-4 text-sm">
          <PauseCircle className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
          <span>New videos are paused for everyone right now. This isn’t about your account or your plan, and upgrading won’t change it.</span>
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat
          label="Credits"
          value={wallet ? (wallet.unlimited ? "Unlimited" : wallet.balance) : "—"}
          sub={wallet?.unlimited ? `Nothing is taken off. Your own balance stays at ${wallet.balance}` : wallet ? (wallet.plan !== "0" ? `${wallet.plan} from your plan, which expire at renewal` : "Credits are the only limit") : "Can’t be read right now"}
        />
        <Stat
          label="Exports today"
          value={wallet ? (wallet.unlimited ? `${wallet.exportsToday}, unlimited` : `${wallet.exportsToday} of ${wallet.exportLimit}`) : "—"}
          sub={wallet?.unlimited ? "No daily limit." : "Your plan’s daily limit; it resets at midnight UTC. Jobs on your own key don’t count."}
        />
        {g.shortfall ? (
          <Stat label="Unresolved balance" value={`${displayCreditsFromStored(g.shortfall).toLocaleString("en-US")} cr`} sub="Our team will contact you" tone="danger" />
        ) : (
          <Stat
            label="Plan"
            value={sub ? planName(sub.plan_id) : "None"}
            sub={
              sub
                ? `${SUB_STATUS[sub.status] ?? sub.status}${
                    sub.current_period_end && ["trialing", "active"].includes(sub.status) ? ` · ${sub.cancel_at_period_end ? "ends" : "renews"} ${date(sub.current_period_end)}` : ""
                  }`
                : readyPlans.length
                  ? "Choose one below"
                  : "Plans aren’t on sale yet"
            }
          />
        )}
      </div>

      {sub && (
        <div className="frame flex flex-col gap-4 bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="grid gap-1 text-sm">
            {sub.status === "past_due" && (
              <p className="font-medium text-danger">Your last payment didn’t go through, so new jobs are paused. We’ll try again automatically; update your card with the button below to carry on straight away.</p>
            )}
            {sub.status === "unpaid" && <p className="font-medium text-danger">We couldn’t take your renewal payment and won’t try again automatically, so new jobs are paused. Update your card with the button below to continue your plan.</p>}
            {sub.status === "paused" && <p className="font-medium">Your plan is paused, so it isn’t charged and doesn’t renew.</p>}
            {sub.status === "incomplete" && <p className="font-medium">Your first payment isn’t complete yet. Your credits are added once it goes through.</p>}
            {sub.status === "canceled" && <p className="font-medium">Your plan has ended. {readyPlans.length > 0 && "Choose a plan below to start again."}</p>}
            {sub.status === "expired" && <p className="font-medium">Your plan didn’t start because the first payment wasn’t completed. {readyPlans.length > 0 && "Choose a plan below to try again."}</p>}
            {["trialing", "active"].includes(sub.status) &&
              (sub.cancel_at_period_end ? (
                <p className="font-medium">Your plan is cancelled and won’t renew. It stays active until {date(sub.current_period_end)}.</p>
              ) : (
                <p>{sub.current_period_end ? `Renews automatically on ${date(sub.current_period_end)}, charged to your saved payment method.` : "Renews automatically, charged to your saved payment method."} Your new month’s credits are added once that payment goes through; unused plan credits don’t roll over.</p>
              ))}
            {sub.payment_method_status === "missing" && ["trialing", "active", "past_due"].includes(sub.status) && !sub.cancel_at_period_end && (
              <p className="font-medium text-danger">There’s no saved payment method, so your next renewal can’t be charged.</p>
            )}
          </div>
          {(actions.manage || actions.cancel) && (
            <div className="flex flex-col gap-2 sm:w-56">
              {actions.manage && (
                <Button variant="outline" onClick={() => void portal()} disabled={busy === "portal"}>
                  {busy === "portal" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : actions.manageKind === "update_card" ? "Update card and pay" : "Manage billing"}
                </Button>
              )}
              {actions.cancel && (
                <Button variant="ghost" onClick={() => void cancel()} disabled={busy === "cancel"}>
                  {busy === "cancel" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : "Cancel plan"}
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {actions.subscribe && readyPlans.length > 0 && <PlanChoices plans={readyPlans} mode="subscribe" />}
      {actions.upgrade && upgrades.length > 0 && readyPlans.length > 0 && (
        <div>
          <p className="t-label text-muted">Upgrade</p>
          <p className="mt-1 text-sm text-ink-2">You’re charged the prorated difference now and get only the extra credits, as soon as it’s paid.</p>
          <PlanChoices plans={readyPlans.filter((p) => upgrades.includes(p.id))} mode="upgrade" />
        </div>
      )}
      {!sub && readyPlans.length === 0 && <p className="text-sm text-muted">Plans aren’t on sale yet. Your current credits keep working.</p>}
      {sub && ["trialing", "active", "past_due", "unpaid", "paused"].includes(sub.status) && !actions.manage && !actions.cancel && (
        <p className="text-sm text-muted">To change or cancel your plan, email us and we’ll do it for you.</p>
      )}

      <p aria-live="polite" className="text-sm">{message}</p>

    </div>
  );
}

function PlanChoices({ plans, mode }: { plans: PanelPlan[]; mode: "subscribe" | "upgrade" }) {
  return (
    <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {plans.map((p) => (
        <div key={p.id} className="frame flex flex-col p-4">
          <p className="font-medium">{p.name}</p>
          <p className="mt-2 font-display text-2xl font-semibold tracking-tight">
            {formatUsd(p.priceCents!)}
            <span className="text-sm font-normal text-muted">{p.interval === "year" ? "/year" : "/month"}</span>
          </p>
          <p className="font-mono text-xs text-muted">
            {displayCreditsFromStored(p.credits!).toLocaleString("en-US")} credits a month · ~{videosPerPack(p.credits!)[0]}–{videosPerPack(p.credits!)[1]} videos
          </p>
          <PlanButton plan={p.id} mode={mode} label={mode === "upgrade" ? `Upgrade to ${p.name}` : `Choose ${p.name}`} variant="primary" className="mt-4" />
        </div>
      ))}
    </div>
  );
}
