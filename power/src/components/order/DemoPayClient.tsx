"use client";
import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, XCircle } from "lucide-react";
import { Notice, OrderShell, Spinner } from "./ui";

export function DemoPayClient({ orderId, token, amount, packageLabel, alreadyPaid }: { orderId: string; token: string; amount: string; packageLabel: string; alreadyPaid: boolean }) {
  const [busy, setBusy] = useState<null | "success" | "failure">(null);
  const [error, setError] = useState<string | null>(null);
  const statusUrl = `/order/${encodeURIComponent(orderId)}?t=${encodeURIComponent(token)}`;

  const simulate = async (outcome: "success" | "failure") => {
    setBusy(outcome);
    setError(null);
    try {
      const res = await fetch("/api/payments/demo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ orderId, token, outcome }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong");
      window.location.assign(data.redirectUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setBusy(null);
    }
  };

  return (
    <OrderShell right="Payment sandbox">
      <div role="status" className="mx-auto mt-6 max-w-[1240px] px-4 sm:px-8">
        <div className="rounded-2xl bg-[#fff8e6] px-5 py-3 text-center text-[13.5px] font-semibold text-ink shadow-[inset_0_0_0_1px_rgba(196,140,0,0.35)]">
          Development payment sandbox — no real charge. Nothing entered here is a real transaction.
        </div>
      </div>
      <main className="mx-auto grid max-w-xl gap-6 px-4 pb-24 pt-12">
        <div className="rounded-[2rem] bg-white p-7 hairline sm:p-9">
          <p className="eyebrow">Order {orderId}</p>
          <h1 className="mt-3 text-[34px] font-medium tracking-[-0.04em]">Simulate a payment</h1>
          <p className="mt-2 text-[14.5px] leading-relaxed text-stone">
            Real payments run through Kashier once credentials are configured. Here you can test both outcomes of the order flow. A simulated success is recorded as <strong className="text-ink">demo paid</strong> and never counted as revenue.
          </p>
          <div className="mt-6 flex items-end justify-between rounded-3xl bg-paper p-5">
            <span className="text-[13px] text-stone">{packageLabel}</span>
            <span className="text-[32px] font-semibold tracking-[-0.05em]">{amount}</span>
          </div>
          {alreadyPaid ? (
            <div className="mt-6">
              <Notice title="This order is already paid">
                <Link href={statusUrl} className="font-medium text-crimson underline underline-offset-4">
                  Continue to your order
                </Link>
              </Notice>
            </div>
          ) : (
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <button type="button" disabled={!!busy} onClick={() => simulate("success")} className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ink text-[14px] font-medium text-white transition hover:bg-char disabled:opacity-50">
                {busy === "success" ? <Spinner /> : <CheckCircle2 className="h-4 w-4" />} Simulate success
              </button>
              <button type="button" disabled={!!busy} onClick={() => simulate("failure")} className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-white text-[14px] font-medium text-ink hairline transition hover:bg-paper disabled:opacity-50">
                {busy === "failure" ? <Spinner /> : <XCircle className="h-4 w-4 text-crimson" />} Simulate failure
              </button>
            </div>
          )}
          {error && (
            <div className="mt-4">
              <Notice tone="crimson" title="Couldn't record the outcome">{error}</Notice>
            </div>
          )}
        </div>
      </main>
    </OrderShell>
  );
}
