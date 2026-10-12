"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { CreditCard, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { ProductId } from "@/content/pricing";
import type { PayPalPublic } from "@/lib/wallets";
import { PaymentSheet, type CardOption, type PaidResult, type SheetItem } from "./PaymentSheet";
import { cn } from "@/lib/cn";

type State = { status: "idle" | "loading" } | { status: "error"; message: string; contact?: string };

/**
 * Starts checkout for one product. With PayPal it opens a window offering PayPal, card,
 * Apple Pay and Google Pay; with Stripe it redirects straight to Stripe Checkout.
 */
export function CheckoutButton({
  product,
  label,
  variant = "outline",
  size = "md",
  className,
  buttonClassName,
  autoRefill = false,
  cardOption = false,
  cardClassName,
}: {
  product: ProductId;
  label: string;
  variant?: "primary" | "ink" | "outline";
  size?: "md" | "lg";
  className?: string;
  buttonClassName?: string;
  /** Packs only: save the card so the same pack is bought again when credits run out. */
  autoRefill?: boolean;
  /** Also offer "Pay with debit or credit card" (Paymob card page, or PayPal guest checkout). */
  cardOption?: boolean;
  cardClassName?: string;
}) {
  const router = useRouter();
  const [state, setState] = useState<State>({ status: "idle" });
  const [sheet, setSheet] = useState<{ item: SheetItem; paypal: PayPalPublic; card: CardOption } | null>(null);
  const withRefill = autoRefill && product !== "priority" && product !== "api_access";
  const closeSheet = useCallback(() => setSheet(null), []);

  const toSignup = () => router.push(`/signup?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);

  /** Main button: show the payment window when PayPal is the provider, otherwise go straight to checkout. */
  async function open() {
    if (withRefill) return start();
    setState({ status: "loading" });
    try {
      const res = await fetch(`/api/checkout/options?product=${encodeURIComponent(product)}`, { cache: "no-store" });
      const data = (await res.json()) as { signedIn?: boolean; provider?: string | null; paypal?: PayPalPublic | null; item?: SheetItem; card?: CardOption | null };
      if (res.ok && data.signedIn === false) return toSignup();
      if (res.ok && data.provider === "paypal" && data.paypal && data.item) {
        setState({ status: "idle" });
        setSheet({ item: data.item, paypal: data.paypal, card: data.card ?? { provider: "paypal" } });
        return;
      }
    } catch {
      // Fall through to the plain redirect checkout.
    }
    await start();
  }

  function paid(r: PaidResult) {
    const q = new URLSearchParams({ provider: "paypal", status: r.status, ...(r.product ? { product: r.product } : {}) });
    router.push(`/checkout/success?${q}`);
  }

  async function start(method?: "card") {
    setState({ status: "loading" });
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product, ...(withRefill ? { autoRefill: true } : {}), ...(method ? { method } : {}) }),
      });
      const data = (await res.json()) as { url?: string; error?: string; contact?: string; code?: string };
      if (data.code === "auth_required") return toSignup();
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
      <Button variant={variant} size={size} onClick={() => void open()} disabled={state.status === "loading"} aria-busy={state.status === "loading"} className={cn("w-full", buttonClassName)}>
        {state.status === "loading" ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden /> Opening checkout…
          </>
        ) : (
          label
        )}
      </Button>
      {cardOption && (
        <button
          type="button"
          onClick={() => void start("card")}
          disabled={state.status === "loading"}
          className={cn("inline-flex items-center justify-center gap-1.5 text-sm underline underline-offset-4 opacity-80 hover:opacity-100 disabled:opacity-40", cardClassName)}
        >
          <CreditCard className="size-4" aria-hidden /> Pay with debit or credit card
        </button>
      )}
      {sheet && <PaymentSheet product={product} item={sheet.item} paypal={sheet.paypal} card={sheet.card} onClose={closeSheet} onRedirect={(method) => {
            setSheet(null);
            void start(method);
          }} onPaid={paid} />}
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
