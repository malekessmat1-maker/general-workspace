"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertTriangle, Download, Loader2, PauseCircle, X } from "lucide-react";
import { PlanButton } from "@/components/pricing/PlanButton";
import { Button } from "@/components/ui/Button";
import { formatUsd } from "@/content/pricing";
import { formatExports, isUnlimitedExports } from "@/lib/billing/units";
import { cn } from "@/lib/cn";

export type PanelPlan = { id: string; name: string; priceCents: number | null; interval: "month" | "year" | null; generationCredits: number | null; exports: number | "unlimited" | null; ready: boolean };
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
  operations: { id: string; kind: string; state: string; max_generation: number; max_export: number; stop_reason: string | null; has_result: boolean; has_partial: boolean; created_at: string }[];
};
/** What the customer can do with their plan right now (decided on the server). */
export type PanelActions = { subscribe: boolean; upgrade: boolean; cancel: boolean; manage: boolean };
export type PanelDraft = {
  id: string;
  kind: string;
  reason: string;
  created_at: string;
  quote: { ok: true; generation: number; export: number } | { ok: false; code: string };
};

/** "1 export", "30 exports" (one per finished video). */
const exportCount = (n: number) => formatExports(n).toLowerCase();

const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }) : "—");

/** Customer words for each job state. Nothing here mentions the provider. */
const STATE: Record<string, { label: string; detail: string }> = {
  reserved: { label: "Starting", detail: "Its maximum cost is set aside; it’s about to be sent to the studio." },
  submitting: { label: "Starting", detail: "Sending it to the studio now." },
  submission_uncertain: { label: "Checking", detail: "We’re confirming whether this job reached the studio. Its reserved credits stay set aside until we know — nothing more will be charged." },
  running: { label: "Making your video", detail: "In production." },
  stopping: { label: "Stopping", detail: "We asked the studio to stop. Work already done may still be charged, up to what was reserved." },
  completed: { label: "Finishing", detail: "Done — confirming the final cost." },
  failed: { label: "Didn’t finish", detail: "Confirming the final cost. You’re only charged for work the studio completed." },
  canceled: { label: "Stopped", detail: "Confirming the final cost." },
  reconciling: { label: "Confirming cost", detail: "We’re confirming the exact cost. You won’t be charged more than was reserved." },
  settled: { label: "Done", detail: "Charged for what it used; the rest was returned to your plan." },
  released: { label: "Not started", detail: "Nothing was charged." },
};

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

/** Why saved work can't start right now — kept distinct from "not enough credits". */
const BLOCKED: Record<string, string> = {
  spending_path_disabled: "Instant generation is paused for everyone right now. Nothing on your account needs to change, and nothing was charged.",
  no_enforceable_maximum: "This request can’t be started yet. Nothing was charged.",
};

const REASON: Record<string, string> = {
  insufficient_allowance: "Not enough credits on your plan",
  account_frozen: "Paid work is paused on your account",
  shortfall_open: "Paid work is paused on your account",
  submissions_blocked: "New videos were paused for everyone",
  active_job: "Another video was still running",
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
  drafts,
}: {
  ready: boolean;
  /** A payment provider is selected, so plans can be bought. */
  selling: boolean;
  plans: PanelPlan[];
  upgrades: string[];
  actions: PanelActions;
  summary: PanelSummary | null;
  drafts: PanelDraft[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [prompt, setPrompt] = useState<{ generation: { available: number; required: number }; export: { available: number; required: number } } | null>(null);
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

  async function resume(d: PanelDraft) {
    if (!d.quote.ok) return;
    setBusy(d.id);
    setMessage(null);
    const { res, data } = await post(`/api/billing/drafts/${d.id}`, { action: "resume", quote: { generation: d.quote.generation, export: d.quote.export } });
    setBusy(null);
    if (res.ok) {
      setMessage("Resumed. Its maximum cost is now set aside.");
      router.refresh();
    } else if (data.code === "insufficient_allowance") {
      setPrompt({ generation: data.generation as { available: number; required: number }, export: data.export as { available: number; required: number } });
    } else if (data.code === "quote_changed") {
      setMessage("The amount needed changed. Check the new amount and press Resume again.");
      router.refresh();
    } else {
      setMessage(String(data.error ?? "This can't start yet."));
    }
  }

  async function discard(d: PanelDraft) {
    if (!confirm("Discard this saved request? Nothing has been charged for it.")) return;
    setBusy(d.id);
    await post(`/api/billing/drafts/${d.id}`, { action: "discard" });
    setBusy(null);
    router.refresh();
  }

  async function stop(id: string) {
    if (!confirm("Stop this video? Work the studio has already done may still be charged, up to what was reserved. Any verified part is kept for you.")) return;
    setBusy(id);
    const { data } = await post(`/api/billing/operations/${id}`, { action: "stop" });
    setBusy(null);
    setMessage(data.state === "stopping" ? "Stopping — we’ll show the final cost once the studio confirms." : "Stopped.");
    router.refresh();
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
  const e = summary?.export ?? { remaining: 0, reserved: 0, available: 0, shortfall: 0 };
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
        <Stat label="Available credits" value={g.available.toLocaleString("en-US")} sub={g.reserved ? `${g.reserved.toLocaleString("en-US")} set aside for running work` : "None set aside"} />
        <Stat label="Exports" value={isUnlimitedExports(e.available) ? "Unlimited" : e.available.toLocaleString("en-US")} sub={e.reserved ? `${e.reserved.toLocaleString("en-US")} set aside` : "Available now"} />
        {g.shortfall || e.shortfall ? (
          <Stat label="Unresolved balance" value={`${g.shortfall.toLocaleString("en-US")} cr`} sub={e.shortfall ? `and ${exportCount(e.shortfall)}` : "Our team will contact you"} tone="danger" />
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
              <p className="font-medium text-danger">Your last payment didn’t go through. We’ll try again automatically; update your payment method to keep your plan.</p>
            )}
            {sub.status === "unpaid" && <p className="font-medium text-danger">We couldn’t take your renewal payment and won’t try again automatically. Update your payment method to continue your plan.</p>}
            {sub.status === "paused" && <p className="font-medium">Your plan is paused, so it isn’t charged and doesn’t renew.</p>}
            {sub.status === "incomplete" && <p className="font-medium">Your first payment isn’t complete yet. Your allowance is added once it goes through.</p>}
            {sub.status === "canceled" && <p className="font-medium">Your plan has ended. {readyPlans.length > 0 && "Choose a plan below to start again."}</p>}
            {sub.status === "expired" && <p className="font-medium">Your plan didn’t start because the first payment wasn’t completed. {readyPlans.length > 0 && "Choose a plan below to try again."}</p>}
            {["trialing", "active"].includes(sub.status) &&
              (sub.cancel_at_period_end ? (
                <p className="font-medium">Your plan is cancelled and won’t renew. It stays active until {date(sub.current_period_end)}.</p>
              ) : (
                <p>{sub.current_period_end ? `Renews automatically on ${date(sub.current_period_end)}, charged to your saved payment method.` : "Renews automatically, charged to your saved payment method."} Your new allowance is added once that payment goes through.</p>
              ))}
            {sub.payment_method_status === "missing" && ["trialing", "active", "past_due"].includes(sub.status) && !sub.cancel_at_period_end && (
              <p className="font-medium text-danger">There’s no saved payment method, so your next renewal can’t be charged.</p>
            )}
          </div>
          {(actions.manage || actions.cancel) && (
            <div className="flex flex-col gap-2 sm:w-56">
              {actions.manage && (
                <Button variant="outline" onClick={() => void portal()} disabled={busy === "portal"}>
                  {busy === "portal" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : "Payment method & invoices"}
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

      {drafts.length > 0 && (
        <section aria-labelledby="waiting-title">
          <h3 id="waiting-title" className="font-medium">Waiting for you</h3>
          <p className="mt-1 text-sm text-ink-2">We kept these requests. They start only when you press Resume — paying or renewing never starts them by itself.</p>
          <ul className="mt-4 grid gap-3">
            {drafts.map((d) => (
              <li key={d.id} className="frame grid gap-3 p-4 sm:grid-cols-[1fr_auto] sm:items-center">
                <div className="text-sm">
                  <p className="font-medium">{d.kind === "revise" ? "Video edit" : "New video"} · saved {date(d.created_at)}</p>
                  <p className="text-muted">{REASON[d.reason] ?? "Couldn’t start"}.</p>
                  <p className="mt-1">
                    {d.quote.ok
                      ? `Resume sets aside up to ${d.quote.generation.toLocaleString("en-US")} credits${d.quote.export ? ` and ${exportCount(d.quote.export)}` : ""}. You’re charged only what it uses.`
                      : BLOCKED[d.quote.code] ?? "This can’t start right now. Nothing was charged."}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button variant="ink" onClick={() => void resume(d)} disabled={!d.quote.ok || busy === d.id}>
                    {busy === d.id ? <Loader2 className="size-4 animate-spin" aria-hidden /> : "Resume"}
                  </Button>
                  <Button variant="ghost" onClick={() => void discard(d)} disabled={busy === d.id} aria-label="Discard this saved request">
                    <X className="size-4" aria-hidden />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {summary && summary.operations.length > 0 && (
        <section aria-labelledby="jobs-title">
          <h3 id="jobs-title" className="font-medium">Recent videos</h3>
          <ul className="mt-4 grid gap-3">
            {summary.operations.map((o) => {
              const s = STATE[o.state] ?? { label: o.state, detail: "" };
              const canStop = ["reserved", "running"].includes(o.state);
              return (
                <li key={o.id} className="frame grid gap-3 p-4 sm:grid-cols-[1fr_auto] sm:items-center">
                  <div className="text-sm">
                    <p className="font-medium">
                      {s.label} <span className="font-normal text-muted">· {date(o.created_at)} · up to {Number(o.max_generation).toLocaleString("en-US")} credits</span>
                    </p>
                    <p className="text-ink-2">{s.detail}</p>
                    {!o.has_result && o.has_partial && <p className="mt-1">The part finished before it stopped was saved for you.</p>}
                    {!o.has_result && !o.has_partial && ["settled", "canceled", "failed"].includes(o.state) && (
                      <p className="mt-1 text-muted">No playable part was saved, so there’s nothing to download. Your request details are kept on your account.</p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {o.has_result && (
                      <a href={`/api/billing/operations/${o.id}/file?download=1`} className="inline-flex h-11 items-center gap-2 rounded-full border border-line-strong px-4 text-sm">
                        <Download className="size-4" aria-hidden /> Video
                      </a>
                    )}
                    {!o.has_result && o.has_partial && (
                      <a href={`/api/billing/operations/${o.id}/file?partial=1&download=1`} className="inline-flex h-11 items-center gap-2 rounded-full border border-line-strong px-4 text-sm">
                        <Download className="size-4" aria-hidden /> Saved part
                      </a>
                    )}
                    {canStop && (
                      <Button variant="outline" onClick={() => void stop(o.id)} disabled={busy === o.id}>
                        {busy === o.id ? <Loader2 className="size-4 animate-spin" aria-hidden /> : "Stop"}
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <p aria-live="polite" className="text-sm">{message}</p>

      {prompt && (
        <PlanPrompt
          need={prompt}
          plans={actions.upgrade ? readyPlans.filter((p) => upgrades.includes(p.id)) : actions.subscribe ? readyPlans : []}
          mode={actions.upgrade ? "upgrade" : "subscribe"}
          pastDue={Boolean(sub && ["past_due", "unpaid"].includes(sub.status))}
          emptyText={
            !sub || !["trialing", "active", "past_due", "unpaid", "paused"].includes(sub.status)
              ? "Plans aren’t on sale yet."
              : actions.upgrade
                ? "You’re on our largest plan. Your next allowance is added when your next renewal payment goes through."
                : "Upgrades aren’t available for your plan right now. Email us and we’ll help."
          }
          onPortal={actions.manage ? () => void portal() : null}
          onClose={() => setPrompt(null)}
        />
      )}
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
            {p.generationCredits!.toLocaleString("en-US")} credits · {p.exports === "unlimited" ? "unlimited exports" : `${p.exports} exports`}
          </p>
          <PlanButton plan={p.id} mode={mode} label={mode === "upgrade" ? `Upgrade to ${p.name}` : `Choose ${p.name}`} variant="primary" className="mt-4" />
        </div>
      ))}
    </div>
  );
}

/** The subscription popup: shown when a request needs more allowance than the plan has. The request is kept. */
export function PlanPrompt({
  need,
  plans,
  mode,
  pastDue,
  emptyText,
  onPortal,
  onClose,
}: {
  need: { generation: { available: number; required: number }; export: { available: number; required: number } };
  plans: PanelPlan[];
  mode: "subscribe" | "upgrade";
  pastDue: boolean;
  /** Shown when there's no plan to offer. */
  emptyText: string;
  onPortal: (() => void) | null;
  onClose: () => void;
}) {
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="plan-prompt-title" className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[var(--radius-lg)] bg-bg p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <h2 id="plan-prompt-title" className="t-h3">Your plan needs more credits for this</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-2 hover:bg-surface">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <p className="mt-3 text-ink-2">
          This needs up to {need.generation.required.toLocaleString("en-US")} credits
          {need.export.required ? ` and ${exportCount(need.export.required)}` : ""}; you have {need.generation.available.toLocaleString("en-US")} credits
          {need.export.required ? ` and ${exportCount(need.export.available)}` : ""} available. Your request is saved — nothing was charged.
        </p>
        <p className="mt-2 text-sm text-muted">After paying, come back and press Resume. Nothing starts on its own.</p>
        {pastDue && (
          <div className="mt-5">
            <p className="text-sm">Your last payment didn’t go through. Updating your payment method lets your plan renew.</p>
            {onPortal && (
              <Button variant="ink" onClick={onPortal} className="mt-3">
                Update payment method
              </Button>
            )}
          </div>
        )}
        {plans.length > 0 ? (
          <PlanChoices plans={plans} mode={mode} />
        ) : (
          !pastDue && <p className="mt-5 text-sm">{emptyText}</p>
        )}
      </div>
    </div>
  );
}
