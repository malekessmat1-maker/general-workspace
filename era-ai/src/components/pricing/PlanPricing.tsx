import { Check, Zap } from "lucide-react";
import { apiAccess, creditPacks, formatUsd, priority } from "@/content/pricing";
import { billingPlans, paymentSelection, publicPlan, type PublicPlan } from "@/lib/billing/server";
import { CheckoutButton } from "./CheckoutButton";
import { PlanButton } from "./PlanButton";

/** How plans work — the approved rules the billing system enforces. */
export const PLAN_RULES = [
  "Each plan includes generation credits and a number of exports (one per finished video or edit), added every time a month is paid.",
  "Unused credits and exports don’t roll over: each paid month starts fresh.",
  "Before a video starts, its estimated cost plus a safety margin is set aside. You’re charged what it actually costs, never more than that, and the rest is released.",
  "Upgrading adds only the difference in credits, once the upgrade is paid.",
  "When you run out of credits, the chat stops and tells you. Nothing more is made or charged until you add credits.",
] as const;

const per = (p: PublicPlan) => (p.interval === "year" ? "/year" : "/month");
const exportsLine = (e: PublicPlan["exports"]) => (e === "unlimited" ? "Unlimited exports" : `${e!.toLocaleString("en-US")} exports`);
/** What each tier includes beyond credits and exports (from the tier descriptions). */
const tierExtras = (id: string) => (creditPacks.find((c) => c.id === id)?.features ?? []).filter((f) => !/export minutes|video exports/i.test(f));

function Tick() {
  return (
    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white/12 ring-1 ring-white/15">
      <Check className="size-3.5" strokeWidth={2.5} aria-hidden />
    </span>
  );
}

/**
 * Subscription plans on a dark stage. Only plans whose every value is configured
 * are shown, and only once a payment provider is selected (none is yet); until
 * then the section says plans are on the way. Credit packs are no longer sold.
 */
export function PlanPricing({ headingId, heading, lead }: { headingId: string; heading: React.ReactNode; lead: React.ReactNode }) {
  const plans = paymentSelection().provider ? billingPlans().filter((p) => p.ready).map(publicPlan) : [];
  return (
    <div className="relative isolate overflow-hidden rounded-[32px] bg-[#040406] px-4 pb-10 pt-14 text-white sm:px-8 md:px-12 md:pb-14 md:pt-20">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute left-1/2 top-[8%] h-[70%] w-[46%] -translate-x-1/2 rotate-[18deg] rounded-[50%] bg-[radial-gradient(closest-side,#3b6cff_0%,#1d3fd6_45%,transparent_100%)] opacity-70 blur-[60px] motion-safe:animate-[aurora_22s_ease-in-out_infinite_alternate]" />
        <div className="absolute inset-0 bg-[radial-gradient(90%_70%_at_50%_45%,transparent,rgba(4,4,6,0.9))]" />
      </div>
      <p
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-2 -z-10 select-none text-center font-display text-[clamp(5rem,19vw,15rem)] font-bold leading-none tracking-[-0.06em] text-transparent [background:linear-gradient(180deg,rgba(70,110,255,0.4),rgba(70,110,255,0.03)_80%)_text] md:top-4"
      >
        Plans
      </p>

      <div className="relative mx-auto max-w-3xl pt-[clamp(1.5rem,6vw,4.5rem)] text-center">
        <p className="font-display text-xl font-semibold tracking-tight text-[#9cc4ff] sm:text-2xl">Era AI</p>
        <h2 id={headingId} className="t-h2 mt-3">{heading}</h2>
        <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-white/70">{lead}</p>
      </div>

      {plans.length > 0 ? (
        <ul className="relative mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {plans.map((p) => (
            <li key={p.id} className="flex flex-col rounded-[28px] border border-white/15 bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.02))] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-2xl">
              <h3 className="flex items-center gap-2 text-xl font-medium">
                {p.name}
                {p.recommended && <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium">Most popular</span>}
              </h3>
              <p className="mt-1 text-sm text-white/60">{p.blurb}</p>
              <p className="mt-2 font-display text-[2.6rem] font-semibold leading-none tracking-[-0.04em]">
                {formatUsd(p.priceCents!)}
                <span className="ml-1 text-lg font-normal tracking-normal text-white/55">{per(p)}</span>
              </p>
              <ul className="mt-6 grid gap-3 text-sm text-white/85">
                <li className="flex items-start gap-3"><Tick /><span className="pt-0.5"><strong className="font-semibold text-white">{p.generationCredits!.toLocaleString("en-US")}</strong> generation credits a month</span></li>
                <li className="flex items-start gap-3"><Tick /><span className="pt-0.5"><strong className="font-semibold text-white">{exportsLine(p.exports)}</strong> a month</span></li>
                {tierExtras(p.id).map((f) => (
                  <li key={f} className="flex items-start gap-3"><Tick /><span className="pt-0.5">{f}</span></li>
                ))}
              </ul>
              <div className="mt-auto pt-8">
                <PlanButton plan={p.id} label={`Choose ${p.name}`} buttonClassName="h-10! border-0! bg-white! text-black! hover:bg-white/85! text-sm!" />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="relative mx-auto mt-12 max-w-2xl rounded-[28px] border border-white/15 bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.02))] p-6 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-2xl sm:p-8">
          <p className="font-display text-2xl font-semibold tracking-tight">Plans are on the way.</p>
          <p className="mt-3 text-white/70">
            Credit packs are no longer sold. Credits already on your account keep working, and this page will list every plan and exactly what it includes as soon as they open.
          </p>
        </div>
      )}

      <div className="relative mx-auto mt-10 max-w-3xl">
        <p className="t-label text-center text-white/60">How plans work</p>
        <ul className="mt-4 grid gap-3 text-[0.9375rem] text-white/80">
          {PLAN_RULES.map((r) => (
            <li key={r} className="flex items-start gap-3"><Tick /><span className="pt-0.5">{r}</span></li>
          ))}
        </ul>
      </div>

      <div id="priority" className="mt-10 flex scroll-mt-24 flex-col gap-4 rounded-[28px] border border-white/15 bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.02))] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-2xl sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <p className="flex max-w-2xl items-start gap-3 text-white/75">
          <Zap aria-hidden className="mt-1 size-4 shrink-0 text-[#9cc4ff]" fill="currentColor" />
          <span>
            <strong className="font-semibold text-white">Priority, {formatUsd(priority.priceCents)} once, yours for life.</strong> {priority.pitch} Around half the wait on processing, rendering and export.
          </span>
        </p>
        <CheckoutButton product="priority" label={`Add Priority — ${formatUsd(priority.priceCents)}`} variant="outline" className="shrink-0 sm:w-64" buttonClassName="border-0! bg-white! text-black! hover:bg-white/85!" />
      </div>
      <p className="mt-4 text-center text-sm text-white/60">
        The developer API and API keys are a one-time {formatUsd(apiAccess.priceCents)} unlock. <a href="/developers" className="text-white underline underline-offset-4">Learn more</a>
      </p>
    </div>
  );
}
