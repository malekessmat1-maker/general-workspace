"use client";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Check, CreditCard, FileSignature, FolderOpen, RefreshCw } from "lucide-react";
import { formatUsd } from "@/lib/catalog";
import { MagneticButton } from "@/components/ui/MagneticButton";
import { Field, Notice, OrderShell, Spinner, inputCls } from "./ui";

interface OrderView {
  id: string;
  packageLabel: string;
  videos: string;
  amountUsd: number;
  name: string;
  email: string;
  paymentStatus: "pending" | "demo_paid" | "paid" | "failed";
  paymentProvider: string | null;
  agreementStatus: "none" | "sent" | "demo_signed" | "signed" | "declined";
  agreementProvider: string | null;
  signerName: string | null;
  signedAt: string | null;
}

interface Props {
  token: string;
  order: OrderView;
  agreementText: string | null;
  esign: { provider: string; verified: boolean; demoAllowed: boolean };
  projectId: string | null;
  accountExists: boolean;
  sessionMatches: boolean;
}

async function post(url: string, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.issues?.[0]?.message ?? data.error ?? "Something went wrong");
  return data;
}

export function OrderStatus({ token, order, agreementText, esign, projectId, accountExists, sessionMatches }: Props) {
  const paid = order.paymentStatus === "paid" || order.paymentStatus === "demo_paid";
  const signed = order.agreementStatus === "signed" || order.agreementStatus === "demo_signed";
  const current = !paid ? 0 : !signed ? 1 : 2;
  const statusUrl = `/order/${encodeURIComponent(order.id)}?t=${encodeURIComponent(token)}`;

  return (
    <OrderShell right={`Order ${order.id}`}>
      <main className="mx-auto max-w-[1100px] px-4 pb-24 pt-10 sm:px-8 sm:pt-14">
        <p className="eyebrow">{order.packageLabel} · {order.videos}</p>
        <h1 className="display mt-3 text-[clamp(2.2rem,5.5vw,4.2rem)]">
          {current === 0 ? (order.paymentStatus === "failed" ? "Payment didn't go through." : "Awaiting payment.") : current === 1 ? "Payment confirmed." : projectId ? "You're all set." : "Almost there."}
        </h1>

        <ol className="mt-10 grid gap-3 sm:grid-cols-3" aria-label="Onboarding progress">
          {[
            { icon: <CreditCard className="h-4 w-4" />, t: "Payment", s: paymentLabel(order) },
            { icon: <FileSignature className="h-4 w-4" />, t: "Agreement", s: agreementLabel(order) },
            { icon: <FolderOpen className="h-4 w-4" />, t: "Workspace", s: projectId ? "Created" : signed ? "Ready to create" : "Locked" },
          ].map((s, i) => (
            <li key={s.t} aria-current={i === current ? "step" : undefined} className={`flex items-center gap-3 rounded-2xl p-4 transition ${i === current ? "bg-ink text-white" : "bg-white hairline"}`}>
              <span className={`grid h-9 w-9 place-items-center rounded-xl ${i < current || (i === 2 && projectId) ? "bg-crimson text-white" : i === current ? "bg-white/10" : "bg-paper text-stone"}`}>
                {i < current || (i === 2 && projectId) ? <Check className="h-4 w-4" /> : s.icon}
              </span>
              <span>
                <span className="block text-[14px] font-semibold">{s.t}</span>
                <span className={`block text-[12.5px] ${i === current ? "text-white/60" : "text-stone"}`}>{s.s}</span>
              </span>
            </li>
          ))}
        </ol>

        <section className="mt-6 rounded-[2rem] bg-white p-5 hairline sm:p-9">
          {current === 0 && <PaymentPanel order={order} token={token} />}
          {current === 1 && agreementText && <AgreementPanel order={order} token={token} text={agreementText} esign={esign} />}
          {current === 2 && (
            <OnboardPanel order={order} token={token} projectId={projectId} accountExists={accountExists} sessionMatches={sessionMatches} statusUrl={statusUrl} />
          )}
        </section>

        <p className="mt-6 text-[12.5px] text-stone">
          Keep this page&apos;s link private — it gives access to your order. Questions? Mention order <span className="font-mono">{order.id}</span>.
        </p>
      </main>
    </OrderShell>
  );
}

function paymentLabel(o: OrderView) {
  return { pending: "Awaiting payment", failed: "Failed — retry available", paid: "Paid", demo_paid: "Demo paid (no charge)" }[o.paymentStatus];
}
function agreementLabel(o: OrderView) {
  return { none: "Not signed", sent: "Sent — awaiting signature", declined: "Declined", signed: "Signed", demo_signed: "Demo record (not legally verified)" }[o.agreementStatus];
}

function Heading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-6">
      <h2 className="text-[26px] font-medium tracking-[-0.035em] sm:text-[30px]">{title}</h2>
      {children && <div className="mt-2 max-w-2xl text-[14.5px] leading-relaxed text-stone">{children}</div>}
    </div>
  );
}

function PaymentPanel({ order, token }: { order: OrderView; token: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pay = async () => {
    setBusy(true);
    setError(null);
    try {
      const data = await post(`/api/orders/${encodeURIComponent(order.id)}/pay`, { token });
      window.location.assign(data.redirectUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Payment could not be started");
      setBusy(false);
    }
  };
  return (
    <div>
      <Heading title={order.paymentStatus === "failed" ? "Let's try that again" : "Complete your payment"}>
        {order.paymentStatus === "failed"
          ? "Your payment wasn't completed and you haven't been charged by POWER for this attempt. Your order details are saved."
          : "Your order is saved. Once payment is confirmed by our provider, your service agreement unlocks here."}
      </Heading>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[40px] font-semibold tracking-[-0.05em]">{formatUsd(order.amountUsd)}</p>
        <div className="flex flex-wrap gap-3">
          {order.paymentStatus === "pending" && order.paymentProvider === "kashier" && (
            <button type="button" onClick={() => location.reload()} className="inline-flex h-12 items-center gap-2 rounded-full px-5 text-[14px] font-medium hairline transition hover:bg-paper">
              <RefreshCw className="h-4 w-4" /> I&apos;ve paid — refresh
            </button>
          )}
          <MagneticButton variant="crimson" onClick={pay} disabled={busy}>
            {busy ? <Spinner /> : <CreditCard className="h-4 w-4" />} {order.paymentStatus === "failed" ? "Retry payment" : "Continue to payment"}
          </MagneticButton>
        </div>
      </div>
      {error && (
        <div className="mt-4">
          <Notice tone="crimson" title="Payment unavailable">{error}</Notice>
        </div>
      )}
    </div>
  );
}

function AgreementPanel({ order, token, text, esign }: { order: OrderView; token: string; text: string; esign: Props["esign"] }) {
  const [name, setName] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const url = `/api/orders/${encodeURIComponent(order.id)}/agreement`;

  const run = async (body: unknown) => {
    setBusy(true);
    setError(null);
    try {
      const data = await post(url, body);
      if (data.status === "demo_signed" || data.status === "signed") location.reload();
      else {
        setMessage(data.message ?? null);
        setBusy(false);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setBusy(false);
    }
  };

  const isDemo = esign.provider === "demo";
  return (
    <div>
      <Heading title="Review & sign your agreement">
        {order.paymentStatus === "demo_paid" && <span className="mb-2 block font-medium text-[#8a6100]">This order was paid in the development sandbox — no real charge was made.</span>}
        Your service agreement is generated from your order. Read it in full before signing.
      </Heading>
      <div tabIndex={0} aria-label="Service agreement" className="max-h-[420px] overflow-y-auto whitespace-pre-wrap rounded-3xl bg-paper p-5 font-mono text-[12.5px] leading-relaxed text-char/90 sm:p-7">
        {text}
      </div>

      {isDemo ? (
        esign.demoAllowed ? (
          <div className="mt-6 flex flex-col gap-5">
            <Notice tone="demo" title="Demo record — not a legally verified electronic signature">
              E-signature isn&apos;t connected in this environment. Typing your name records an acknowledgement for testing the flow only. A legally verified signature requires the configured e-signature provider.
            </Notice>
            <Field label="Type your full name" htmlFor="signer">
              <input id="signer" autoComplete="name" className={inputCls()} value={name} onChange={(e) => setName(e.target.value)} placeholder={order.name} />
            </Field>
            <label className="flex items-start gap-3 text-[14px] text-char/80">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-4 w-4 accent-[#e31737]" />
              I have read the agreement and understand this demo record is not a legally verified electronic signature.
            </label>
            <div>
              <MagneticButton variant="dark" disabled={busy || name.trim().length < 2 || !consent} onClick={() => run({ action: "demo_sign", token, signerName: name, consent })}>
                {busy ? <Spinner /> : <FileSignature className="h-4 w-4" />} Record demo acknowledgement
              </MagneticButton>
            </div>
          </div>
        ) : (
          <div className="mt-6">
            <Notice tone="crimson" title="E-signature isn't configured yet">
              Our team will send your agreement for signature. You&apos;ll receive an email at {order.email}.
            </Notice>
          </div>
        )
      ) : (
        <div className="mt-6 flex flex-col gap-4">
          {order.agreementStatus === "sent" || message ? (
            <Notice title="Check your inbox">
              {message ?? `We've emailed a signing link to ${order.email}. This page updates once the signature is confirmed.`}
            </Notice>
          ) : order.agreementStatus === "declined" ? (
            <Notice tone="crimson" title="The agreement was declined">If this was a mistake, send it again below or contact us.</Notice>
          ) : null}
          <div className="flex flex-wrap gap-3">
            <MagneticButton variant="dark" disabled={busy} onClick={() => run({ action: "start", token })}>
              {busy ? <Spinner /> : <FileSignature className="h-4 w-4" />} {order.agreementStatus === "none" && !message ? "Send agreement for e-signature" : "Resend signing email"}
            </MagneticButton>
            {(order.agreementStatus === "sent" || message) && (
              <button type="button" onClick={() => location.reload()} className="inline-flex h-12 items-center gap-2 rounded-full px-5 text-[14px] font-medium hairline transition hover:bg-paper">
                <RefreshCw className="h-4 w-4" /> I&apos;ve signed — refresh
              </button>
            )}
          </div>
        </div>
      )}
      {error && (
        <div className="mt-4">
          <Notice tone="crimson" title="Couldn't continue">{error}</Notice>
        </div>
      )}
    </div>
  );
}

function OnboardPanel({ order, token, projectId, accountExists, sessionMatches, statusUrl }: { order: OrderView; token: string; projectId: string | null; accountExists: boolean; sessionMatches: boolean; statusUrl: string }) {
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loginHref = `/login?next=${encodeURIComponent(projectId ? `/portal/projects/${projectId}` : statusUrl)}`;

  const onboard = async (withPassword: boolean) => {
    if (withPassword && pw !== pw2) return setError("Passwords don't match");
    setBusy(true);
    setError(null);
    try {
      const data = await post(`/api/orders/${encodeURIComponent(order.id)}/onboard`, withPassword ? { token, password: pw } : { token });
      window.location.assign(data.redirectUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setBusy(false);
    }
  };

  const record = (
    <p className="mb-6 text-[13px] text-stone">
      Agreement {order.agreementStatus === "demo_signed" ? "demo record (not a legally verified electronic signature)" : "signed"} by <span className="font-medium text-ink">{order.signerName}</span>
      {order.signedAt && <> on {new Date(order.signedAt).toLocaleString()}</>}.
    </p>
  );

  if (projectId) {
    return (
      <div>
        <Heading title="Your workspace is ready">Upload footage, references and your brief from your client portal.</Heading>
        {record}
        <MagneticButton variant="crimson" href={sessionMatches ? `/portal/projects/${projectId}` : loginHref}>
          {sessionMatches ? "Open my workspace" : "Sign in to your workspace"} <ArrowRight className="h-4 w-4" />
        </MagneticButton>
      </div>
    );
  }

  if (sessionMatches) {
    return (
      <div>
        <Heading title="Create your project workspace">You&apos;re signed in as {order.email}. We&apos;ll add this order to your account.</Heading>
        {record}
        <MagneticButton variant="crimson" disabled={busy} onClick={() => onboard(false)}>
          {busy ? <Spinner /> : <FolderOpen className="h-4 w-4" />} Create workspace
        </MagneticButton>
        {error && <div className="mt-4"><Notice tone="crimson" title="Couldn't create workspace">{error}</Notice></div>}
      </div>
    );
  }

  if (accountExists) {
    return (
      <div>
        <Heading title="Sign in to continue">An account for {order.email} already exists. Sign in and you&apos;ll return here to attach this order.</Heading>
        {record}
        <MagneticButton variant="dark" href={loginHref}>
          Sign in <ArrowRight className="h-4 w-4" />
        </MagneticButton>
      </div>
    );
  }

  return (
    <div>
      <Heading title="Create your client portal login">Your login is {order.email}. Choose a password to open your dedicated project workspace.</Heading>
      {record}
      <form
        className="grid max-w-xl gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          onboard(true);
        }}
      >
        <input type="email" autoComplete="username" value={order.email} readOnly hidden />
        <Field label="Password" hint="At least 10 characters" htmlFor="pw">
          <input id="pw" type="password" autoComplete="new-password" minLength={10} required className={inputCls()} value={pw} onChange={(e) => setPw(e.target.value)} />
        </Field>
        <Field label="Confirm password" htmlFor="pw2">
          <input id="pw2" type="password" autoComplete="new-password" minLength={10} required className={inputCls()} value={pw2} onChange={(e) => setPw2(e.target.value)} />
        </Field>
        <div>
          <MagneticButton type="submit" variant="crimson" disabled={busy || pw.length < 10}>
            {busy ? <Spinner /> : <FolderOpen className="h-4 w-4" />} Create account & open workspace
          </MagneticButton>
        </div>
        {error && <Notice tone="crimson" title="Couldn't create your account">{error}</Notice>}
      </form>
    </div>
  );
}
