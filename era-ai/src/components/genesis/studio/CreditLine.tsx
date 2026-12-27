"use client";

import { useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { creditFor, type Credit } from "./credit";

/** Beside the download: the line that names the musician, ready to be copied into the post. */
export function CreditLine({ credit, wrote }: { credit: Credit | null | undefined; wrote: string[] }) {
  const [state, setState] = useState<"idle" | "copied" | "by-hand">("idle");
  const text = useRef<HTMLParagraphElement>(null);
  const c = creditFor(credit, wrote);
  if (!c) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(c.line);
      setState("copied");
      setTimeout(() => setState("idle"), 2500);
    } catch {
      if (text.current) getSelection()?.selectAllChildren(text.current); // a browser that does not allow it
      setState("by-hand");
    }
  };

  return (
    <section data-testid="credit" dir={c.arabic ? "rtl" : "ltr"} className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-[var(--radius-lg)] border border-line px-5 py-4">
      <div className="min-w-0 flex-1 basis-72">
        <p className="text-sm text-muted">{c.says}</p>
        <p ref={text} dir="auto" data-testid="credit-line" className="mt-1 text-sm [overflow-wrap:anywhere]">{c.line}</p>
      </div>
      <Button variant="outline" onClick={() => void copy()} data-testid="credit-copy" data-state={state}>
        {state === "copied" ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />} <span aria-live="polite">{state === "copied" ? c.copied : c.copy}</span>
      </Button>
      {state === "by-hand" ? <p role="status" className="w-full text-sm text-muted">{c.byHand}</p> : null}
    </section>
  );
}
