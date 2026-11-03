import Link from "next/link";
import { Lock } from "lucide-react";
import { includedWith } from "@/lib/plan-features";

/**
 * Shown instead of key management when the account's plan doesn't include connected AI assistants yet (Sequence and
 * above; the developer REST API is Feature and above). The approved 2026-11 pricing card has no one-time API unlock,
 * so this links to the plans; accounts that bought the old unlock keep their access (lib/plan-access.ts).
 */
export function ApiUnlock({ compact = false }: { compact?: boolean }) {
  return (
    <div className="rounded-2xl border border-line-strong bg-surface p-5 sm:p-6">
      <p className="flex items-center gap-2 font-medium"><Lock className="size-4 text-accent-ink" aria-hidden /> Not included with your plan yet</p>
      <p className="mt-2 max-w-xl text-sm text-ink-2">
        {includedWith("assistant")} {includedWith("api")} Videos still use your credits as usual.
      </p>
      <div className={compact ? "mt-4 flex flex-wrap gap-3" : "mt-5 flex flex-wrap items-center gap-3"}>
        <Link href="/pricing" className="inline-flex h-11 items-center rounded-full bg-ink px-5 text-[0.9375rem] font-medium text-bg">See plans</Link>
      </div>
    </div>
  );
}
