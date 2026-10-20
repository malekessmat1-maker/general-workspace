"use client";

import { useState } from "react";
import { ArrowUpRight, Loader2 } from "lucide-react";
import { money } from "@/lib/community";

export function PayoutRequest({ availableCents, contactEmail }: { availableCents: number; contactEmail: string }) {
  const [cents, setCents] = useState(availableCents);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [requestId, setRequestId] = useState("");
  async function request() {
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/community/withdraw", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ amountCents: cents }),
      });
      const data = await res.json() as { requestId?: string; error?: string };
      if (!res.ok || !data.requestId) throw new Error(data.error || "Could not request withdrawal.");
      setRequestId(data.requestId);
      const subject = "Era Community withdrawal request " + data.requestId;
      const body = "Hello Era team,\n\nI've requested a withdrawal of " + money(cents) + " from my Community creator balance.\n\nRequest ID: " + data.requestId + "\n\nPlease reply with the steps needed to complete the payout.\n\nThank you.";
      window.location.href = "mailto:" + contactEmail + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  return <div className="mt-5">
    {requestId ? <div className="rounded-xl border border-[#789aff]/30 bg-[#3B6CFF]/10 p-4 text-sm">
      <p className="font-semibold">Withdrawal request created.</p>
      <p className="mt-2 text-white/60">Your email app should open with a draft for the Era team. Send the email to complete the manual request. We haven't transferred any money.</p>
      <a className="mt-3 inline-block underline" href={"mailto:" + contactEmail + "?subject=" + encodeURIComponent("Era payout request " + requestId)}>Open email again</a>
    </div> : <div className="space-y-3">
      <label className="block text-sm text-white/70" htmlFor="community-withdraw">Amount to request (USD)</label>
      <input id="community-withdraw" type="number" min="10" step=".01" max={availableCents/100} value={(cents/100).toFixed(2)} onChange={(e) => setCents(Math.round(Number(e.target.value)*100))} className="h-12 w-full rounded-xl border border-white/20 bg-[#15161a] px-4 text-white outline-none" />
      <button disabled={busy || cents < 1000 || cents > availableCents} onClick={() => void request()} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-black disabled:opacity-35">
        {busy ? <Loader2 className="size-4 animate-spin" /> : <ArrowUpRight className="size-4" />} Request withdrawal
      </button>
      <p className="text-xs leading-relaxed text-white/45">Requests start at $10. Era currently reviews and processes withdrawals manually by email, not automatically.</p>
    </div>}
    {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
  </div>;
}
