"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Loader2, ShieldCheck } from "lucide-react";

export function CheckoutRedirect({ packageId, label, price }: { packageId: string; label: string; price: string }) {
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      const r = await fetch("/api/checkout", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ packageId }) }).catch(() => null);
      const data = await r?.json().catch(() => null);
      if (!r?.ok || !data?.redirectUrl) return setError(data?.error ?? "We couldn't start checkout. Please try again.");
      window.location.assign(data.redirectUrl);
    })();
  }, [packageId]);

  return (
    <main className="grid min-h-dvh place-items-center bg-paper px-5">
      <div className="w-full max-w-md rounded-[28px] bg-white p-8 text-center card-shadow hairline">
        {error ? (
          <>
            <p className="eyebrow text-crimson">Checkout</p>
            <h1 className="display mt-3 text-[34px]">Something went wrong</h1>
            <p role="alert" className="mt-3 text-[14px] text-stone">
              {error}
            </p>
            <div className="mt-6 flex justify-center gap-2">
              <button type="button" onClick={() => location.reload()} className="h-12 rounded-full bg-ink px-6 text-[14px] font-medium text-white">
                Try again
              </button>
              <Link href="/#pricing" className="grid h-12 place-items-center rounded-full px-6 text-[14px] font-medium hairline">
                Back to pricing
              </Link>
            </div>
          </>
        ) : (
          <>
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-crimson" />
            <h1 className="display mt-5 text-[30px]">Taking you to secure checkout…</h1>
            <p className="mt-3 text-[14px] text-stone">
              {label} · {price}
            </p>
            <p className="mt-6 inline-flex items-center gap-1.5 text-[12px] text-stone">
              <ShieldCheck className="h-4 w-4" /> Payments are processed by Kashier. POWER never sees your card.
            </p>
          </>
        )}
      </div>
    </main>
  );
}
