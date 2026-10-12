import Link from "next/link";
import { Lock } from "lucide-react";
import { CheckoutButton } from "@/components/pricing/CheckoutButton";
import { apiAccess, formatUsd } from "@/content/pricing";
import { paymentProvider } from "@/lib/payments";

/** Shown instead of key management when the account hasn't got API access yet. */
export function ApiUnlock({ compact = false }: { compact?: boolean }) {
  return (
    <div className="rounded-2xl border border-line-strong bg-surface p-5 sm:p-6">
      <p className="flex items-center gap-2 font-medium"><Lock className="size-4 text-accent-ink" aria-hidden /> API access isn’t unlocked yet</p>
      <p className="mt-2 max-w-xl text-sm text-ink-2">
        API keys, the MCP server and connected apps (Claude, ChatGPT, Cursor…) are included with the <strong>Sequence</strong>, <strong>Feature</strong> and <strong>Studio</strong> packs.
        Or unlock them once for {formatUsd(apiAccess.priceCents)} — yours for good. Videos still use your credits as usual.
      </p>
      <div className={compact ? "mt-4 flex flex-wrap gap-3" : "mt-5 flex flex-wrap items-center gap-3"}>
        <CheckoutButton product={apiAccess.id} label={`Unlock API access — ${formatUsd(apiAccess.priceCents)}`} variant="primary" cardOption={paymentProvider() === "paypal"} />
        <Link href="/pricing" className="text-sm font-medium underline underline-offset-4">See packs</Link>
      </div>
    </div>
  );
}
