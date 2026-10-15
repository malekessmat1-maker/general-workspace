"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { loadLemon } from "./lemon";

type State = { status: "idle" | "loading" } | { status: "done"; message: string } | { status: "error"; message: string };

/**
 * Subscribe to a plan (Lemon Squeezy checkout as an overlay on this page) or
 * upgrade an active plan. Nothing is credited here: credits are added only when
 * the payment provider confirms the payment to our server.
 */
export function PlanButton({
  plan,
  mode = "subscribe",
  label,
  variant = "outline",
  className,
  buttonClassName,
}: {
  plan: string;
  mode?: "subscribe" | "upgrade";
  label: string;
  variant?: "primary" | "ink" | "outline";
  className?: string;
  buttonClassName?: string;
}) {
  const router = useRouter();
  const [state, setState] = useState<State>({ status: "idle" });

  async function start() {
    if (mode === "upgrade" && !confirm("Upgrade now? The prorated difference is charged today. The extra credits are added as soon as that payment completes.")) return;
    setState({ status: "loading" });
    try {
      const res = await fetch(mode === "upgrade" ? "/api/billing/upgrade" : "/api/billing/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const data = (await res.json()) as { url?: string; overlay?: boolean; error?: string; code?: string };
      if (data.code === "auth_required") return router.push(`/signup?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      if (!res.ok) return setState({ status: "error", message: data.error ?? "That didn't work. Please try again." });
      if (mode === "upgrade") {
        setState({ status: "done", message: "Upgrade requested. Your extra credits appear once the payment completes." });
        router.refresh();
        return;
      }
      if (data.url) {
        const url = data.url;
        try {
          const ls = await loadLemon();
          ls.Setup({
            eventHandler: (e) => {
              if (e.event !== "Checkout.Success") return;
              ls.Url.Close();
              router.push("/settings?tab=billing&checkout=plan");
            },
          });
          ls.Url.Open(url);
          setState({ status: "idle" });
        } catch {
          window.location.assign(url);
        }
      }
    } catch {
      setState({ status: "error", message: "We couldn't reach checkout. Check your connection and try again." });
    }
  }

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Button variant={variant} onClick={() => void start()} disabled={state.status === "loading"} aria-busy={state.status === "loading"} className={cn("w-full", buttonClassName)}>
        {state.status === "loading" ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden /> One moment…
          </>
        ) : (
          label
        )}
      </Button>
      <div aria-live="polite" className="text-sm">
        {state.status === "error" && <p role="alert" className="text-danger">{state.message}</p>}
        {state.status === "done" && <p role="status">{state.message}</p>}
      </div>
    </div>
  );
}
