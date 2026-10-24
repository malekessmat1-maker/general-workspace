"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Film, Lightbulb, Plus, X, Lock } from "lucide-react";
import { PACKAGES, getPackage, formatUsd, categoryLabel, type PackageCategory, type PowerPackage } from "@/lib/catalog";
import { orderSchema, PLATFORMS } from "@/lib/orderSchema";
import { MagneticButton } from "@/components/ui/MagneticButton";
import { Field, Notice, OrderShell, Spinner, inputCls } from "./ui";

const STEPS = ["Package", "Project", "Summary", "Payment"] as const;

interface Form {
  name: string;
  email: string;
  brand: string;
  platform: string;
  contentType: string;
  hasFootage: boolean | null;
  stylePreferences: string;
  referenceLinks: string[];
  requirements: string;
  scriptTopic: string;
  scriptAudience: string;
  scriptGoals: string;
}

const EMPTY: Form = {
  name: "",
  email: "",
  brand: "",
  platform: "",
  contentType: "",
  hasFootage: null,
  stylePreferences: "",
  referenceLinks: [""],
  requirements: "",
  scriptTopic: "",
  scriptAudience: "",
  scriptGoals: "",
};

const DRAFT_KEY = "power-order-draft";
const ERRORS: Record<string, string> = {
  payments_unavailable: "Online payment isn't configured right now. Your details are saved below — please try again later or contact us.",
  order_not_found: "We couldn't find that order. Please start again.",
  payment_verification_failed: "We couldn't verify the payment response, so nothing was recorded. If you were charged, contact us with your order ID.",
};

export function OrderFlow({ initialPackageId, paymentMode, errorCode }: { initialPackageId: string | null; paymentMode: "live" | "test" | "demo"; errorCode?: string }) {
  const initial = getPackage(initialPackageId);
  const [step, setStep] = useState(0);
  const [pkgId, setPkgId] = useState<string>(initial?.id ?? "long-growth");
  const [category, setCategory] = useState<PackageCategory>(initial?.category ?? "long");
  const [form, setForm] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const pkg = getPackage(pkgId)!;

  // Restore / persist the draft for this browser tab only.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (raw) setForm({ ...EMPTY, ...JSON.parse(raw) });
    } catch {}
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(form));
    } catch {}
  }, [form]);

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("package", pkgId);
    url.searchParams.delete("error");
    history.replaceState(null, "", url.toString());
  }, [pkgId]);

  const go = (n: number) => {
    setStep(n);
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => {
      const { [k as string]: _, ...rest } = e;
      return rest;
    });
  };

  const payload = () => ({
    packageId: pkgId,
    ...form,
    hasFootage: form.hasFootage ?? undefined,
    referenceLinks: form.referenceLinks.map((l) => l.trim()).filter(Boolean),
  });

  const validateDetails = () => {
    const res = orderSchema.safeParse(payload());
    if (res.success) {
      setErrors({});
      return true;
    }
    const map: Record<string, string> = {};
    for (const i of res.error.issues) {
      const key = i.path[0] === "referenceLinks" ? `referenceLinks.${String(i.path[1])}` : String(i.path[0]);
      if (!map[key]) map[key] = i.message;
    }
    setErrors(map);
    requestAnimationFrame(() => document.querySelector<HTMLElement>("[aria-invalid='true']")?.focus());
    return false;
  };

  const submit = async () => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch("/api/orders", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload()) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.issues?.[0]?.message ?? data.error ?? "We couldn't create your order.");
      try {
        sessionStorage.removeItem(DRAFT_KEY);
      } catch {}
      window.location.assign(data.redirectUrl);
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : "We couldn't create your order.");
      setSubmitting(false);
    }
  };

  const needsScriptNotice = form.hasFootage === false && !pkg.scripting;

  return (
    <OrderShell right={`Step ${step + 1} of ${STEPS.length}`}>
      <main className="mx-auto max-w-[1240px] px-4 pb-24 pt-10 sm:px-8 sm:pt-14">
        <div ref={topRef} className="scroll-mt-6">
          <p className="eyebrow">Start with POWER</p>
          <h1 className="display mt-3 text-[clamp(2.4rem,6vw,4.6rem)]">
            Build your <span className="font-bold">order.</span>
          </h1>
        </div>

        {errorCode && ERRORS[errorCode] && (
          <div className="mt-6 max-w-2xl">
            <Notice tone="crimson" title="Payment notice">
              {ERRORS[errorCode]}
            </Notice>
          </div>
        )}

        <Progress step={step} onJump={(n) => n < step && go(n)} />

        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-10">
          <section key={step} className="animate-[stepIn_0.7s_cubic-bezier(0.16,1,0.3,1)] rounded-[2rem] bg-white p-5 hairline sm:p-9" aria-live="polite">
            {step === 0 && (
              <PackageStep
                category={category}
                setCategory={(c) => {
                  setCategory(c);
                  const same = PACKAGES.find((p) => p.category === c && p.tier === pkg.tier);
                  if (same) setPkgId(same.id);
                }}
                pkgId={pkgId}
                setPkgId={setPkgId}
              />
            )}

            {step === 1 && (
              <div className="flex flex-col gap-7">
                <StepTitle n="02" title="Tell us about your project" sub="This becomes your creative brief. You can add more inside your client portal." />
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="Full name" htmlFor="name" error={errors.name}>
                    <input id="name" autoComplete="name" className={inputCls(errors.name)} value={form.name} onChange={(e) => set("name", e.target.value)} aria-invalid={!!errors.name} aria-describedby={errors.name ? "name-error" : undefined} />
                  </Field>
                  <Field label="Email" htmlFor="email" error={errors.email}>
                    <input id="email" type="email" autoComplete="email" className={inputCls(errors.email)} value={form.email} onChange={(e) => set("email", e.target.value)} aria-invalid={!!errors.email} aria-describedby={errors.email ? "email-error" : undefined} />
                  </Field>
                  <Field label="Brand or business" hint="Optional" htmlFor="brand" error={errors.brand}>
                    <input id="brand" autoComplete="organization" className={inputCls(errors.brand)} value={form.brand} onChange={(e) => set("brand", e.target.value)} />
                  </Field>
                  <Field label="Main platform" htmlFor="platform" error={errors.platform}>
                    <select id="platform" className={`${inputCls(errors.platform)} appearance-none`} value={form.platform} onChange={(e) => set("platform", e.target.value)} aria-invalid={!!errors.platform}>
                      <option value="">Select a platform</option>
                      {PLATFORMS.map((p) => (
                        <option key={p}>{p}</option>
                      ))}
                    </select>
                  </Field>
                </div>
                <Field label="Type of content" hint="e.g. podcast episodes, tutorials, brand stories" htmlFor="contentType" error={errors.contentType}>
                  <input id="contentType" className={inputCls(errors.contentType)} value={form.contentType} onChange={(e) => set("contentType", e.target.value)} aria-invalid={!!errors.contentType} />
                </Field>

                <fieldset>
                  <legend className="text-[13px] font-medium text-ink">Do you already have footage?</legend>
                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                    <Choice active={form.hasFootage === true} onClick={() => set("hasFootage", true)} icon={<Film className="h-5 w-5" />} title="Yes, I have footage" sub="We edit what you record." />
                    <Choice active={form.hasFootage === false} onClick={() => set("hasFootage", false)} icon={<Lightbulb className="h-5 w-5" />} title="Not yet" sub="I need ideas and scripts first." />
                  </div>
                  {errors.hasFootage && !needsScriptNotice && (
                    <p role="alert" className="mt-2 text-[12.5px] text-crimson">
                      {errors.hasFootage}
                    </p>
                  )}
                </fieldset>

                {needsScriptNotice && <ScriptNotice pkg={pkg} onSwitch={(id) => { setPkgId(id); setCategory(getPackage(id)!.category); setErrors({}); }} onHasFootage={() => set("hasFootage", true)} />}

                <div className={`grid transition-[grid-template-rows,opacity] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${form.hasFootage === false && pkg.scripting ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
                  <div className="overflow-hidden">
                    <div className="flex flex-col gap-5 rounded-3xl bg-paper p-5 sm:p-6">
                      <p className="eyebrow">Ideas & scripting</p>
                      <Field label="Topic or niche" htmlFor="scriptTopic" error={errors.scriptTopic}>
                        <input id="scriptTopic" className={inputCls(errors.scriptTopic)} value={form.scriptTopic} onChange={(e) => set("scriptTopic", e.target.value)} aria-invalid={!!errors.scriptTopic} tabIndex={form.hasFootage === false ? 0 : -1} />
                      </Field>
                      <Field label="Who is it for?" htmlFor="scriptAudience" error={errors.scriptAudience}>
                        <input id="scriptAudience" className={inputCls(errors.scriptAudience)} value={form.scriptAudience} onChange={(e) => set("scriptAudience", e.target.value)} aria-invalid={!!errors.scriptAudience} tabIndex={form.hasFootage === false ? 0 : -1} />
                      </Field>
                      <Field label="What should the content achieve?" hint="Optional" htmlFor="scriptGoals" error={errors.scriptGoals}>
                        <textarea id="scriptGoals" rows={3} className={inputCls(errors.scriptGoals)} value={form.scriptGoals} onChange={(e) => set("scriptGoals", e.target.value)} tabIndex={form.hasFootage === false ? 0 : -1} />
                      </Field>
                    </div>
                  </div>
                </div>

                <Field label="Editing style preferences" hint="Optional" htmlFor="style" error={errors.stylePreferences}>
                  <textarea id="style" rows={3} placeholder="Pacing, captions, colour, energy, creators you admire…" className={inputCls(errors.stylePreferences)} value={form.stylePreferences} onChange={(e) => set("stylePreferences", e.target.value)} />
                </Field>

                <div className="flex flex-col gap-2">
                  <span className="text-[13px] font-medium text-ink">
                    Reference videos <span className="font-normal text-stone">Optional · up to 10 links</span>
                  </span>
                  {form.referenceLinks.map((l, i) => (
                    <div key={i} className="flex flex-col gap-1">
                      <div className="flex gap-2">
                        <input
                          aria-label={`Reference link ${i + 1}`}
                          type="url"
                          inputMode="url"
                          placeholder="https://"
                          className={inputCls(errors[`referenceLinks.${i}`])}
                          value={l}
                          aria-invalid={!!errors[`referenceLinks.${i}`]}
                          onChange={(e) => {
                            const next = [...form.referenceLinks];
                            next[i] = e.target.value;
                            set("referenceLinks", next);
                          }}
                        />
                        {form.referenceLinks.length > 1 && (
                          <button type="button" aria-label={`Remove link ${i + 1}`} className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-2xl bg-paper text-stone transition hover:text-crimson" onClick={() => set("referenceLinks", form.referenceLinks.filter((_, j) => j !== i))}>
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                      {errors[`referenceLinks.${i}`] && (
                        <p role="alert" className="text-[12.5px] text-crimson">
                          {errors[`referenceLinks.${i}`]}
                        </p>
                      )}
                    </div>
                  ))}
                  {form.referenceLinks.length < 10 && (
                    <button type="button" className="mt-1 inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-medium text-ink hairline transition hover:bg-paper" onClick={() => set("referenceLinks", [...form.referenceLinks, ""])}>
                      <Plus className="h-3.5 w-3.5" /> Add link
                    </button>
                  )}
                </div>

                <Field label="Anything else we should know?" hint="Optional" htmlFor="req" error={errors.requirements}>
                  <textarea id="req" rows={4} className={inputCls(errors.requirements)} value={form.requirements} onChange={(e) => set("requirements", e.target.value)} />
                </Field>
              </div>
            )}

            {step === 2 && <SummaryStep pkg={pkg} form={form} onEdit={go} />}

            {step === 3 && (
              <div className="flex flex-col gap-6">
                <StepTitle n="04" title="Secure payment" sub="You'll be taken to our payment provider to pay in USD. Your agreement and portal access follow right after." />
                {paymentMode === "demo" ? (
                  <Notice tone="demo" title="Development mode — no real payment">
                    Online payments aren&apos;t connected in this environment. Continuing opens a clearly-labelled sandbox where you can simulate an outcome. No card is charged and no revenue is recorded.
                  </Notice>
                ) : (
                  <Notice title={paymentMode === "test" ? "Payment provider in test mode" : "Secure checkout"}>
                    Payment is processed by Kashier. POWER never sees or stores your card details.
                  </Notice>
                )}
                <div className="flex items-end justify-between rounded-3xl bg-paper p-6">
                  <div>
                    <p className="eyebrow">Total due today</p>
                    <p className="mt-1 text-[13px] text-stone">
                      {categoryLabel(pkg.category)} {pkg.name} · {pkg.videoLabel}
                    </p>
                  </div>
                  <p className="text-[40px] font-semibold tracking-[-0.05em]">{formatUsd(pkg.priceUsd)}</p>
                </div>
                {submitError && <Notice tone="crimson" title="We couldn't continue">{submitError}</Notice>}
              </div>
            )}

            <div className="mt-10 flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
              {step > 0 ? (
                <button type="button" onClick={() => go(step - 1)} className="inline-flex h-12 items-center justify-center gap-2 rounded-full px-5 text-[14px] font-medium text-ink transition hover:bg-paper">
                  <ArrowLeft className="h-4 w-4" /> Back
                </button>
              ) : (
                <span />
              )}
              {step < 3 ? (
                <MagneticButton
                  variant="dark"
                  onClick={() => {
                    if (step === 1 && !validateDetails()) return;
                    go(step + 1);
                  }}
                >
                  {step === 0 ? `Continue with ${pkg.name}` : step === 1 ? "Review order" : "Continue to payment"} <ArrowRight className="h-4 w-4" />
                </MagneticButton>
              ) : (
                <MagneticButton variant="crimson" onClick={submit} disabled={submitting}>
                  {submitting ? <Spinner /> : <Lock className="h-4 w-4" />}
                  {submitting ? "Creating order…" : paymentMode === "demo" ? `Open payment sandbox · ${formatUsd(pkg.priceUsd)}` : `Pay ${formatUsd(pkg.priceUsd)}`}
                </MagneticButton>
              )}
            </div>
          </section>

          <SummaryRail pkg={pkg} />
        </div>
      </main>
      <style>{`@keyframes stepIn{from{opacity:0;transform:translateY(24px) scale(.985)}to{opacity:1;transform:none}}`}</style>
    </OrderShell>
  );
}

function Progress({ step, onJump }: { step: number; onJump: (n: number) => void }) {
  return (
    <ol className="mt-10 grid grid-cols-4 gap-2 sm:gap-3" aria-label="Order progress">
      {STEPS.map((s, i) => (
        <li key={s}>
          <button type="button" onClick={() => onJump(i)} disabled={i >= step} className="group w-full text-left disabled:cursor-default" aria-current={i === step ? "step" : undefined}>
            <span className="relative block h-[3px] overflow-hidden rounded-full bg-line">
              <span className="absolute inset-y-0 left-0 rounded-full bg-ink transition-[width] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]" style={{ width: i < step ? "100%" : i === step ? "50%" : "0%" }} />
              {i === step && <span className="absolute inset-y-0 left-0 w-1/2 rounded-full bg-crimson" />}
            </span>
            <span className={`mt-2 flex items-center gap-1.5 text-[12px] font-medium tracking-[-0.01em] transition ${i <= step ? "text-ink" : "text-stone"}`}>
              {i < step ? <Check className="h-3.5 w-3.5 text-crimson" /> : <span className="font-mono text-[10.5px] text-stone">0{i + 1}</span>}
              <span className="hidden sm:inline">{s}</span>
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

function StepTitle({ n, title, sub }: { n: string; title: string; sub?: string }) {
  return (
    <div>
      <p className="font-mono text-[11px] tracking-[0.18em] text-crimson">{n}</p>
      <h2 className="mt-2 text-[28px] font-medium leading-tight tracking-[-0.035em] sm:text-[34px]">{title}</h2>
      {sub && <p className="mt-2 max-w-xl text-[14.5px] leading-relaxed text-stone">{sub}</p>}
    </div>
  );
}

function PackageStep({ category, setCategory, pkgId, setPkgId }: { category: PackageCategory; setCategory: (c: PackageCategory) => void; pkgId: string; setPkgId: (id: string) => void }) {
  const list = useMemo(() => PACKAGES.filter((p) => p.category === category), [category]);
  return (
    <div className="flex flex-col gap-7">
      <StepTitle n="01" title="Choose your package" sub="All prices in USD. You can change your package at any point before payment." />
      <div role="radiogroup" aria-label="Content format" className="relative grid w-full max-w-sm grid-cols-2 rounded-full bg-paper p-1 hairline">
        <span className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-ink shadow-lg transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)]" style={{ transform: category === "short" ? "translateX(100%)" : "none" }} aria-hidden="true" />
        {(["long", "short"] as const).map((c) => (
          <button key={c} role="radio" aria-checked={category === c} type="button" onClick={() => setCategory(c)} className={`relative z-10 h-11 rounded-full text-[14px] font-medium transition-colors duration-300 ${category === c ? "text-white" : "text-ink"}`}>
            {categoryLabel(c)}
          </button>
        ))}
      </div>
      <div role="radiogroup" aria-label="Package" className="grid gap-3 md:grid-cols-3">
        {list.map((p) => {
          const active = p.id === pkgId;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setPkgId(p.id)}
              className={`group relative flex flex-col rounded-3xl p-5 text-left transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 ${
                active ? "bg-ink text-white shadow-[0_30px_60px_-30px_rgba(105,14,34,0.6)]" : "bg-paper text-ink hairline hover:bg-white"
              }`}
            >
              <span className="flex items-center justify-between">
                <span className={`font-mono text-[10.5px] tracking-[0.18em] ${active ? "text-white/60" : "text-stone"}`}>{p.featured ? "FLAGSHIP" : p.tier.toUpperCase()}</span>
                <span className={`grid h-6 w-6 place-items-center rounded-full transition ${active ? "bg-crimson" : "hairline bg-white"}`}>{active && <Check className="h-3.5 w-3.5" />}</span>
              </span>
              <span className="mt-6 text-[20px] font-semibold tracking-[-0.03em]">{p.name}</span>
              <span className="mt-1 text-[34px] font-semibold tracking-[-0.05em]">{formatUsd(p.priceUsd)}</span>
              <span className={`mt-1 text-[13px] ${active ? "text-white/70" : "text-stone"}`}>{p.videoLabel}</span>
              <span className={`mt-4 text-[13px] leading-relaxed ${active ? "text-white/80" : "text-char/70"}`}>{p.positioning}</span>
              {p.managedPosting && <span className="mt-4 w-fit rounded-full bg-crimson px-2.5 py-1 text-[11px] font-medium text-white">Includes managed posting</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Choice({ active, onClick, icon, title, sub }: { active: boolean; onClick: () => void; icon: React.ReactNode; title: string; sub: string }) {
  return (
    <button type="button" role="radio" aria-checked={active} onClick={onClick} className={`flex items-start gap-3 rounded-2xl p-4 text-left transition-all duration-300 ${active ? "bg-ink text-white" : "bg-paper text-ink hairline hover:bg-white"}`}>
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${active ? "bg-crimson" : "bg-white hairline"}`}>{icon}</span>
      <span>
        <span className="block text-[14.5px] font-semibold tracking-[-0.01em]">{title}</span>
        <span className={`block text-[13px] ${active ? "text-white/70" : "text-stone"}`}>{sub}</span>
      </span>
    </button>
  );
}

function ScriptNotice({ pkg, onSwitch, onHasFootage }: { pkg: PowerPackage; onSwitch: (id: string) => void; onHasFootage: () => void }) {
  const options = PACKAGES.filter((p) => p.category === "long" && p.scripting);
  return (
    <Notice tone="crimson" title={`${categoryLabel(pkg.category)} ${pkg.name} doesn't include scripting`}>
      <p>
        {pkg.category === "short"
          ? "Our short-form packages edit and repurpose content you supply. If you need ideas and scripts before recording, our long-form Growth and Full Power packages include them."
          : "Starter edits footage you supply. Growth and Full Power include content ideas and scripts for clients who need to record new content."}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {options.map((o) => (
          <button key={o.id} type="button" onClick={() => onSwitch(o.id)} className="rounded-full bg-ink px-3.5 py-2 text-[12.5px] font-medium text-white transition hover:bg-char">
            Switch to Long-form {o.name} · {formatUsd(o.priceUsd)}
          </button>
        ))}
        <button type="button" onClick={onHasFootage} className="rounded-full bg-white px-3.5 py-2 text-[12.5px] font-medium text-ink hairline transition hover:bg-paper">
          I&apos;ll supply footage
        </button>
      </div>
    </Notice>
  );
}

function SummaryStep({ pkg, form, onEdit }: { pkg: PowerPackage; form: Form; onEdit: (n: number) => void }) {
  const rows: [string, string][] = [
    ["Name", form.name],
    ["Email", form.email],
    ["Brand", form.brand || "—"],
    ["Platform", form.platform],
    ["Content", form.contentType],
    ["Footage", form.hasFootage ? "Supplied by you" : "Ideas & scripts first"],
  ];
  const process = [
    ["Payment", "Pay securely in USD through our payment provider."],
    ["Agreement", "Review and sign your service agreement."],
    ["Portal access", "Create your login and open your dedicated workspace."],
    ["Upload", "Add footage, references and your brief — or start scripting with us."],
    ["Production", "BOOST coordinates the pipeline; POWER reviews every deliverable."],
  ];
  return (
    <div className="flex flex-col gap-8">
      <StepTitle n="03" title="Review your order" />
      <div className="rounded-3xl bg-paper p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="eyebrow">{categoryLabel(pkg.category)}</p>
            <p className="mt-1 text-[24px] font-semibold tracking-[-0.03em]">{pkg.name}</p>
            <p className="text-[13.5px] text-stone">{pkg.videoLabel}</p>
          </div>
          <div className="text-right">
            <p className="text-[32px] font-semibold tracking-[-0.05em]">{formatUsd(pkg.priceUsd)}</p>
            <button type="button" onClick={() => onEdit(0)} className="text-[12.5px] font-medium text-crimson underline-offset-4 hover:underline">
              Change package
            </button>
          </div>
        </div>
        <ul className="mt-5 grid gap-2 sm:grid-cols-2">
          {pkg.includes.map((i) => (
            <li key={i} className="flex gap-2 text-[13.5px] text-char/80">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-crimson" /> {i}
            </li>
          ))}
        </ul>
      </div>
      <div>
        <div className="flex items-center justify-between">
          <p className="eyebrow">Project details</p>
          <button type="button" onClick={() => onEdit(1)} className="text-[12.5px] font-medium text-crimson underline-offset-4 hover:underline">
            Edit
          </button>
        </div>
        <dl className="mt-3 divide-y divide-line rounded-3xl hairline">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-6 px-5 py-3 text-[14px]">
              <dt className="text-stone">{k}</dt>
              <dd className="truncate text-right font-medium">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div>
        <p className="eyebrow">What happens next</p>
        <ol className="relative mt-4 flex flex-col gap-4 pl-8">
          <span className="absolute bottom-2 left-[11px] top-2 w-px bg-line" aria-hidden="true" />
          {process.map(([t, d], i) => (
            <li key={t} className="relative">
              <span className={`absolute -left-8 top-0.5 grid h-[23px] w-[23px] place-items-center rounded-full font-mono text-[10px] ${i === 0 ? "bg-crimson text-white" : "bg-white hairline text-stone"}`}>{i + 1}</span>
              <p className="text-[14.5px] font-semibold tracking-[-0.01em]">{t}</p>
              <p className="text-[13.5px] text-stone">{d}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function SummaryRail({ pkg }: { pkg: PowerPackage }) {
  return (
    <aside className="lg:sticky lg:top-8 lg:self-start">
      <div className="relative overflow-hidden rounded-[2rem] bg-ink p-7 text-white card-shadow">
        <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-crimson/40 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 -left-16 h-64 w-64 rounded-full bg-burgundy/60 blur-3xl" aria-hidden="true" />
        <div className="relative">
          <p className="font-mono text-[10.5px] tracking-[0.18em] text-white/50">YOUR PACKAGE</p>
          <p key={pkg.id} className="mt-4 animate-[stepIn_0.6s_cubic-bezier(0.16,1,0.3,1)] text-[13px] text-white/60">
            {categoryLabel(pkg.category)}
          </p>
          <p className="text-[30px] font-semibold tracking-[-0.04em]">{pkg.name}</p>
          <p className="mt-6 text-[56px] font-semibold leading-none tracking-[-0.06em]">{formatUsd(pkg.priceUsd)}</p>
          <p className="mt-2 text-[13px] text-white/60">USD · {pkg.videoLabel}</p>
          <div className="my-6 h-px bg-white/10" />
          <ul className="flex flex-col gap-2.5">
            {pkg.includes.slice(0, 5).map((i) => (
              <li key={i} className="flex gap-2 text-[13px] text-white/80">
                <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-crimson" /> {i}
              </li>
            ))}
          </ul>
          <p className="mt-6 text-[12px] leading-relaxed text-white/50">
            {pkg.managedPosting ? "Includes managed posting & scheduling." : "Managed posting is not included in this package."} Thumbnails are not part of POWER&apos;s services.
          </p>
        </div>
      </div>
    </aside>
  );
}
