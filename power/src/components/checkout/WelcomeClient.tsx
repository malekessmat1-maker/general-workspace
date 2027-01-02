"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Copy, Loader2 } from "lucide-react";

export function PaymentPoller() {
  const router = useRouter();
  useEffect(() => {
    let n = 0;
    const t = setInterval(() => {
      if (++n > 60) return clearInterval(t);
      router.refresh();
    }, 3000);
    return () => clearInterval(t);
  }, [router]);
  return <Loader2 className="mx-auto h-8 w-8 animate-spin text-crimson" />;
}

export function RetryPayment({ orderId, token }: { orderId: string; token: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          const r = await fetch(`/api/orders/${orderId}/pay`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token }) }).catch(() => null);
          const d = await r?.json().catch(() => null);
          if (r?.ok && d?.redirectUrl) return window.location.assign(d.redirectUrl);
          setBusy(false);
          setError(d?.error ?? "Couldn't restart checkout.");
        }}
        className="h-12 rounded-full bg-ink px-6 text-[14px] font-medium text-white disabled:opacity-50"
      >
        {busy ? "Opening checkout…" : "Try payment again"}
      </button>
      {error && <p className="mt-2 text-[13px] text-crimson">{error}</p>}
    </div>
  );
}

export function ClaimPortal({ orderId, token, code }: { orderId: string; token: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <div className="mx-auto mt-6 rounded-[24px] bg-ink p-6 text-white">
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/50">Your client portal code</p>
        <p data-portal-code className="mt-3 whitespace-nowrap font-mono text-[clamp(20px,6.4vw,34px)] font-bold tracking-[0.08em]">
          {code}
        </p>
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code);
              setCopied(true);
            } catch {}
          }}
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-[12.5px] font-medium hover:bg-white/20"
        >
          {copied ? <Check className="h-4 w-4 text-[#22c55e]" /> : <Copy className="h-4 w-4" />} {copied ? "Copied" : "Copy code"}
        </button>
      </div>
      <p className="mt-4 text-[13px] text-stone">Save this code somewhere safe — it's how you get back into your portal. Never share it: anyone with the code can open your workspace.</p>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          const r = await fetch("/api/welcome/claim", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ orderId, token }) }).catch(() => null);
          const d = await r?.json().catch(() => null);
          if (r?.ok && d?.redirect) return window.location.assign(d.redirect);
          setBusy(false);
          setError(d?.error ?? "Couldn't open your portal. Use your code on the sign-in page.");
        }}
        className="group mt-6 inline-flex h-13 items-center gap-2 rounded-full bg-crimson px-7 py-3.5 text-[15px] font-medium text-white shadow-[0_18px_40px_-14px_rgba(227,23,55,0.7)] transition hover:bg-[#c8102e] disabled:opacity-60"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Enter BOOSTER <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" /></>}
      </button>
      {error && <p className="mt-2 text-[13px] text-crimson">{error}</p>}
    </div>
  );
}
