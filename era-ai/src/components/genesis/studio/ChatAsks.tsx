"use client";

import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/Button";
import type { Consent, CostAsked } from "./chat";

const BOX = "rounded-[var(--radius-md)] border border-line-strong p-4 text-sm outline-none";

/** The question before the first message that could go to Claude. Neither answer is suggested, and the message waits for it. */
export function ConsentCard({ consent, ar, busy, onSay }: { consent: Consent; ar: boolean; busy: boolean; onSay: (answer: "given" | "declined") => void }) {
  const words = consent.words[ar ? "ar" : "en"];
  const box = useRef<HTMLElement>(null);
  useEffect(() => box.current?.focus(), []);
  return (
    <section ref={box} tabIndex={-1} className={BOX} dir={ar ? "rtl" : "ltr"} lang={ar ? "ar" : "en"} aria-labelledby="claude-title" data-testid="claude-consent">
      <h2 id="claude-title" className="font-medium">{words.title}</h2>
      <p className="mt-2 text-ink-2">{words.text}</p>
      <p className="mt-2 text-ink-2">{words.more}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="outline" disabled={busy} onClick={() => onSay("given")}>{words.yes}</Button>
        <Button variant="outline" disabled={busy} onClick={() => onSay("declined")}>{words.no}</Button>
      </div>
    </section>
  );
}

/** A change that uses rented computer time starts only after this yes. */
export function CostCard({ asked, ar, busy, onYes, onNo }: { asked: CostAsked; ar: boolean; busy: boolean; onYes: () => void; onNo: () => void }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => box.current?.focus(), []);
  return (
    <section ref={box} tabIndex={-1} className={BOX} dir={ar ? "rtl" : "ltr"} lang={ar ? "ar" : "en"} aria-label={ar ? "تأكيد التكلفة" : "Confirm the cost"} data-testid="confirm-cost">
      <p>{asked.say}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button disabled={busy} onClick={onYes}>{ar ? "أيوه، ابدأ" : "Yes, start"}</Button>
        <Button variant="outline" disabled={busy} onClick={onNo}>{ar ? "لأ" : "No"}</Button>
      </div>
    </section>
  );
}
