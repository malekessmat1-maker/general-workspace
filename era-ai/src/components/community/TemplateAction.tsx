"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Check, Loader2, LockKeyhole } from "lucide-react";
import { money } from "@/lib/community";

type Props = { templateId: string; priceCents: number; canUse: boolean; isCreator: boolean; signedIn: boolean };

export function TemplateAction({ templateId, priceCents, canUse, isCreator, signedIn }: Props) {
  const router = useRouter();
  const params = useSearchParams();
  const sessionId = params.get("session_id");
  const [state, setState] = useState<"idle" | "working" | "confirming" | "success">("idle");
  const [error, setError] = useState("");
  useEffect(() => {
    if (!sessionId || !signedIn || canUse) return;
    let cancelled = false;
    fetch("/api/community/confirm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sessionId }) })
      .then(async (r) => {
        const data = await r.json() as { error?: string };
        if (!r.ok) throw new Error(data.error || "Payment confirmation wasn't completed.");
        if (!cancelled) { setState("success"); router.replace("/community/" + templateId); router.refresh(); }
      })
      .catch((e) => { if (!cancelled) { setError((e as Error).message); setState("idle"); } });
    return () => { cancelled = true; };
  }, [sessionId, signedIn, canUse, router, templateId]);

  async function action() {
    if (!signedIn) { router.push("/login?next=/community/" + templateId); return; }
    if (isCreator) { router.push("/community/dashboard"); return; }
    setState("working"); setError("");
    try {
      if (canUse) {
        const res = await fetch("/api/community/use", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ templateId }),
        });
        const data = await res.json() as { error?: string; dnaId?: string };
        if (!res.ok || !data.dnaId) throw new Error(data.error || "Couldn't save template.");
        try { localStorage.setItem("era.dna.active", data.dnaId); } catch {}
        router.push("/chat");
        router.refresh();
        return;
      }
      const res = await fetch("/api/community/checkout", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ templateId }),
      });
      const data = await res.json() as { url?: string; error?: string; alreadyOwned?: boolean };
      if (data.alreadyOwned) { router.refresh(); return; }
      if (!res.ok || !data.url) throw new Error(data.error || "Couldn't start checkout.");
      window.location.assign(data.url);
    } catch (e) {
      setError((e as Error).message);
      setState("idle");
    }
  }
  return <div className="space-y-3">
    <button type="button" onClick={() => void action()} disabled={state !== "idle"} className="inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-full bg-[#3B6CFF] px-6 text-sm font-semibold text-white disabled:opacity-60">
      {state === "working" || state === "confirming" ? <Loader2 className="size-4 animate-spin" /> :
        canUse ? <Check className="size-4" /> : <LockKeyhole className="size-4" />}
      {state === "working" ? "Working…" : state === "confirming" ? "Verifying…" : isCreator ? "Manage my template" : canUse ? "Use this DNA" : !signedIn ? "Sign in to get template" : "Buy template — " + money(priceCents)}
      <ArrowRight className="size-4" />
    </button>
    {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
    {priceCents > 0 && !canUse && <p className="text-center text-xs leading-relaxed text-white/45">Paid DNA unlocks only after a verified payment. Era receives 10%, the creator earns 90%.</p>}
    {canUse && <p className="text-center text-xs text-white/45">Adds a copy to your personal DNA library and activates it for your next edit.</p>}
  </div>;
}
