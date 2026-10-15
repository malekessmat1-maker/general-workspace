"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { ProductId } from "@/content/pricing";
import { cn } from "@/lib/cn";
import { loadLemon } from "./lemon";

type State = { status: "idle" | "loading" } | { status: "error"; message: string; contact?: string };

/**
 * Starts checkout for one product. With Lemon Squeezy it opens as an overlay on this page (card,
 * Apple Pay, Google Pay, PayPal); with PayPal or Stripe it redirects to their checkout.
 */
export function CheckoutButton({
  product,
  label,
  variant = "outline",
  size = "md",
  className,
  buttonClassName,
  autoRefill = false,
}: {
  product: ProductId;
  label: string;
  variant?: "primary" | "ink" | "outline";
  size?: "md" | "lg";
  className?: string;
  buttonClassName?: string;
  /** Retired with credit packs; kept so older callers still compile. Never sent. */
  autoRefill?: boolean;
}) {
  const router = useRouter();
  const [state, setState] = useState<State>({ status: "idle" });
  void autoRefill;
  const toSignup = () => router.push(`/signup?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);

  async function start() {
    setState({ status: "loading" });
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product }),
      });
      const data = (await res.json()) as { url?: string; overlay?: boolean; error?: string; contact?: string; code?: string };
      if (data.code === "auth_required") return toSignup();
      if (res.ok && data.url && data.overlay) {
        const url = data.url;
        try {
          const ls = await loadLemon();
          ls.Setup({
            eventHandler: (e) => {
              if (e.event !== "Checkout.Success") return;
              ls.Url.Close();
              router.push(`/checkout/success?provider=lemonsqueezy&product=${encodeURIComponent(product)}`);
            },
          });
          ls.Url.Open(url);
          setState({ status: "idle" });
        } catch {
          window.location.assign(url); // Overlay blocked: use Lemon Squeezy's checkout page instead.
        }
        return;
      }
      if (res.ok && data.url) {
        window.location.assign(data.url);
        return;
      }
      setState({ status: "error", message: data.error ?? "Checkout is unavailable right now.", contact: data.contact });
    } catch {
      setState({ status: "error", message: "We couldn't reach checkout. Check your connection and try again." });
    }
  }

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Button variant={variant} size={size} onClick={() => void start()} disabled={state.status === "loading"} aria-busy={state.status === "loading"} className={cn("w-full", buttonClassName)}>
        {state.status === "loading" ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden /> Opening checkout…
          </>
        ) : (
          label
        )}
      </Button>
      <div aria-live="polite" className="text-sm">
        {state.status === "error" && (
          <p role="alert" className="text-danger">
            {state.message}{" "}
            {state.contact && (
              <a className="underline underline-offset-2" href={`mailto:${state.contact}?subject=${encodeURIComponent(`Buying: ${product}`)}`}>
                {state.contact}
              </a>
            )}
          </p>
        )}
      </div>
    </div>
  );
}
