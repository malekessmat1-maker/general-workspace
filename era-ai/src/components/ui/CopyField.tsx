"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/cn";

/** A value or code block with a copy button. */
export function CopyField({ value, block = false, className }: { value: string; block?: boolean; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className={cn("group relative rounded-xl border border-line bg-raised", className)}>
      {block ? (
        <pre className="overflow-x-auto p-4 pr-12 font-mono text-xs leading-relaxed text-ink-2">{value}</pre>
      ) : (
        <code className="block overflow-x-auto whitespace-nowrap px-4 py-3 pr-12 font-mono text-sm">{value}</code>
      )}
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
        aria-label="Copy"
        className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-lg text-muted hover:bg-surface hover:text-ink"
      >
        {copied ? <Check className="size-4 text-success" aria-hidden /> : <Copy className="size-4" aria-hidden />}
      </button>
    </div>
  );
}
