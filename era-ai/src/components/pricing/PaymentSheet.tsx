"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CreditCard, Link2, Loader2, X } from "lucide-react";
import { CopyField } from "@/components/ui/CopyField";
import { Button } from "@/components/ui/Button";
import {
  setupApplePay,
  setupGooglePay,
  WalletCancelled,
  type ApplePay,
  type GooglePay,
  type PayPalPublic,
  type WalletItem,
  type WalletServer,
} from "@/lib/wallets";

export type SheetItem = WalletItem & { description: string };
/** How card payments are taken: Paymob's card page (with the local-currency price, if not USD) or PayPal guest checkout. */
export type CardOption = { provider: "paymob"; charge: string | null } | { provider: "paypal" };
export type PaidResult = {
  status: "paid" | "review" | "pending";
  product?: string;
};

/**
 * The "How would you like to pay?" window: PayPal, card, and Apple Pay / Google Pay when
 * this browser and the PayPal account support them (otherwise those buttons just don't appear).
 */
export function PaymentSheet({
  product,
  item,
  paypal,
  onClose,
  onRedirect,
  onPaid,
  card,
}: {
  product: string;
  item: SheetItem;
  paypal: PayPalPublic;
  onClose: () => void;
  onRedirect: (method?: "card") => void;
  card: CardOption;
  onPaid: (r: PaidResult) => void;
}) {
  const [apple, setApple] = useState<ApplePay | null>(null);
  const [google, setGoogle] = useState<GooglePay | null>(null);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState<null | "redirect" | "wallet">(null);
  const [error, setError] = useState<string | null>(null);
  const googleSlot = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const paidRef = useRef<PaidResult | null>(null);

  // Ask PayPal which wallets are available here. Failures just mean "no wallets".
  useEffect(() => {
    let live = true;
    // Give up after 12 s so a blocked script never leaves the spinner up.
    const settle = <T,>(p: Promise<T | null>) =>
      Promise.race([
        p.catch(() => null),
        new Promise<null>((r) => setTimeout(() => r(null), 12_000)),
      ]);
    Promise.all([
      settle(setupApplePay(paypal)),
      settle(setupGooglePay(paypal)),
    ]).then(([a, g]) => {
      if (!live) return;
      setApple(a);
      setGoogle(g);
      setChecking(false);
    });
    return () => {
      live = false;
    };
  }, [paypal]);

  const server: WalletServer = {
    async createOrder() {
      const res = await fetch("/api/checkout/wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        orderId?: string;
        error?: string;
      };
      if (!res.ok || !data.orderId)
        throw new Error(data.error ?? "We couldn't start the payment.");
      return data.orderId;
    },
    async capture(orderId) {
      const res = await fetch("/api/checkout/wallet/capture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        status?: PaidResult["status"];
        product?: string;
        error?: string;
      };
      if (res.status === 402 || (!res.ok && !data.status))
        throw new Error(data.error ?? "The payment didn't go through.");
      paidRef.current = {
        status: data.status ?? "pending",
        product: data.product,
      };
    },
  };

  // Called straight from the click so Safari / Chrome treat it as a user gesture.
  function payWith(wallet: ApplePay | GooglePay) {
    setError(null);
    setBusy("wallet");
    wallet
      .pay(item, server)
      .then(() => onPaid(paidRef.current ?? { status: "pending" }))
      .catch((err: unknown) => {
        setBusy(null);
        if (!(err instanceof WalletCancelled))
          setError(
            err instanceof Error
              ? err.message
              : "The payment didn't go through.",
          );
      });
  }

  // Google renders its own branded button.
  useEffect(() => {
    const slot = googleSlot.current;
    if (!google || !slot) return;
    slot.replaceChildren(google.button(() => payWith(google)));
    return () => slot.replaceChildren();
    // payWith only closes over stable values and setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [google]);

  useEffect(() => {
    dialog.current?.focus();
    const onKey = (e: KeyboardEvent) =>
      e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [busy, onClose]);

  // A link to the same checkout, to pay later, on another device, or by someone else (credits still go to this account).
  const [link, setLink] = useState<{ status: "idle" | "loading" } | { status: "ready"; url: string }>({ status: "idle" });
  async function getLink() {
    setError(null);
    setLink({ status: "loading" });
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product, method: "card" }),
      });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !data.url) throw new Error(data.error ?? "We couldn't make a payment link.");
      setLink({ status: "ready", url: data.url });
    } catch (err) {
      setLink({ status: "idle" });
      setError(err instanceof Error ? err.message : "We couldn't make a payment link.");
    }
  }

  const redirect = (method?: "card") => {
    setBusy("redirect");
    onRedirect(method);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
      onClick={() => !busy && onClose()}
    >
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pay-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl border border-line bg-bg p-6 text-ink shadow-2xl outline-none sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="pay-title" className="text-lg font-semibold tracking-tight">
              How would you like to pay?
            </h2>
            <p className="mt-1 text-sm text-muted">
              {item.label.replace(/^Era AI — /, "")} · {item.description} ·{" "}
              <span className="text-ink">${item.amount}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={Boolean(busy)}
            aria-label="Close"
            className="rounded-full p-1.5 text-muted hover:bg-surface hover:text-ink disabled:opacity-40"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>

        <div className="mt-6 flex flex-col gap-3">
          {apple && (
            <div
              className={busy ? "pointer-events-none opacity-50" : undefined}
            >
              <apple-pay-button
                buttonstyle="black"
                type="pay"
                locale="en-US"
                onClick={() => payWith(apple)}
                className="apple-pay"
              />
            </div>
          )}
          {google && (
            <div
              ref={googleSlot}
              className={
                busy
                  ? "pointer-events-none h-12 w-full opacity-50"
                  : "h-12 w-full"
              }
            />
          )}
          {checking && (
            <p className="flex items-center justify-center gap-2 py-1 text-xs text-muted">
              <Loader2 className="size-3.5 animate-spin" aria-hidden /> Checking
              for Apple Pay and Google Pay…
            </p>
          )}

          <Button
            variant="primary"
            onClick={() => redirect()}
            disabled={Boolean(busy)}
            className="w-full"
          >
            {busy === "redirect" ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : null}{" "}
            Pay with PayPal
          </Button>
          <Button
            variant="outline"
            onClick={() => redirect("card")}
            disabled={Boolean(busy)}
            className="w-full"
          >
            <CreditCard className="size-4" aria-hidden /> Debit or credit card
          </Button>
          {card.provider === "paymob" && card.charge && <p className="-mt-1 text-center text-xs text-muted">Card payments are charged as {card.charge}.</p>}
        </div>

        <div className="mt-4 border-t border-line pt-4">
          {link.status === "ready" ? (
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium">Your payment link</p>
              <CopyField value={link.url} />
              <p className="text-xs text-muted">Open it on any device, or send it to whoever is paying. It works for a limited time, and the purchase is added to this account.</p>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void getLink()}
              disabled={Boolean(busy) || link.status === "loading"}
              className="inline-flex w-full items-center justify-center gap-1.5 text-sm underline underline-offset-4 opacity-80 hover:opacity-100 disabled:opacity-40"
            >
              {link.status === "loading" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Link2 className="size-4" aria-hidden />} Get a payment link instead
            </button>
          )}
        </div>

        <div aria-live="polite" className="mt-4 min-h-5 text-sm">
          {busy === "wallet" && (
            <p className="flex items-center gap-2 text-muted">
              <Loader2 className="size-4 animate-spin" aria-hidden /> Finishing
              your payment…
            </p>
          )}
          {error && (
            <p role="alert" className="text-danger">
              {error}
            </p>
          )}
        </div>
        <p className="text-xs text-muted">
          {card.provider === "paymob"
            ? "Card payments are processed securely by Paymob, and PayPal payments by PayPal. No PayPal account is needed to pay by card."
            : "Payments are processed securely by PayPal. A PayPal account isn’t needed for card, Apple Pay or Google Pay."}
        </p>
      </div>
    </div>,
    document.body,
  );
}
