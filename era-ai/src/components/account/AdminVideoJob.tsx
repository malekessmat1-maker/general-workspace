"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Buttons for a video job that needs a person. */
export function AdminVideoJob({ id, canResubmit }: { id: string; canResubmit: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function run(action: "refresh" | "resubmit" | "fail") {
    if (action === "resubmit" && !confirm("Only resubmit if you have checked the provider dashboard and this job is NOT there. Resubmitting can create a second, billable job. Continue?")) return;
    if (action === "fail" && !confirm("Mark this job as failed and return the customer's credits?")) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/video-jobs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action }) });
      const data = (await res.json()) as { status?: string; error?: string };
      setMessage(res.ok ? `Now: ${data.status}` : data.error ?? "Failed");
      router.refresh();
    } catch {
      setMessage("Network error");
    } finally {
      setBusy(false);
    }
  }

  const btn = "rounded-full border border-line-strong px-3 py-1.5 text-xs disabled:opacity-40";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" disabled={busy} onClick={() => void run("refresh")} className={btn}>Check status</button>
      {canResubmit && <button type="button" disabled={busy} onClick={() => void run("resubmit")} className={btn}>Resubmit…</button>}
      <button type="button" disabled={busy} onClick={() => void run("fail")} className={btn}>Fail &amp; refund…</button>
      {message && <span className="text-xs text-muted">{message}</span>}
    </div>
  );
}
