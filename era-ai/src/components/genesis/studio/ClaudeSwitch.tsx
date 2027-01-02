"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import type { Consent } from "./chat";
import { engine } from "./engine";

const NOW: Record<Consent["state"], string> = {
  given: "On. The messages you type in the editor's chat are sent to Claude.",
  declined: "Off. Your messages stay with Era.",
  withdrawn: "Off. Your messages stay with Era.",
  none: "Off. You have not been asked yet. Your messages stay with Era.",
  outdated: "Off. The text below has changed since you agreed. Your messages stay with Era.",
};

/** Settings: whether messages typed in the editor's chat go to Claude, and the way to take a yes back. */
export function ClaudeSwitch() {
  const [consent, setConsent] = useState<Consent | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void engine<Consent>("chat/consent").then((r) => {
      if (!live) return;
      setConsent(r.ok ? r.data : null);
      if (!r.ok && r.status !== 404) setError(r.error);
    });
    return () => {
      live = false;
    };
  }, []);

  async function say(answer: "given" | "withdrawn") {
    if (!consent) return;
    setBusy(true);
    setError(null);
    const r = await engine<Consent>("chat/consent", "PUT", { answer, version: consent.version });
    if (r.ok) setConsent(r.data);
    else {
      setError(r.error);
      const now = r.status === 409 ? await engine<Consent>("chat/consent") : null; // other words by now: show those
      if (now?.ok) setConsent(now.data);
    }
    setBusy(false);
  }

  if (consent === undefined) return <p className="text-sm text-muted">Loading.</p>;
  if (consent === null || (!consent.available && consent.state !== "given")) return error ? <p role="alert" className="field-error">{error}</p> : <p className="text-sm text-ink-2">No outside AI model is used in the editor&apos;s chat at the moment. Your messages stay with Era.</p>;
  const on = consent.state === "given";
  return (
    <div className="grid max-w-xl gap-4 text-[0.9375rem]" data-testid="claude-switch" data-state={consent.state}>
      <p role="status">{NOW[consent.state]}</p>
      <details className="text-sm text-ink-2" open={!on}>
        <summary className="cursor-pointer">What is sent, and what is not</summary>
        <p className="mt-2">{consent.words.en.text}</p>
        <p className="mt-2">{consent.words.en.more}</p>
        <p className="mt-4" dir="rtl" lang="ar">{consent.words.ar.text}</p>
        <p className="mt-2" dir="rtl" lang="ar">{consent.words.ar.more}</p>
      </details>
      <div>
        {on ? <Button variant="outline" disabled={busy} onClick={() => void say("withdrawn")}>Stop sending my messages</Button>
          : <Button variant="outline" disabled={busy} onClick={() => void say("given")}>{consent.words.en.yes}</Button>}
      </div>
      {error ? <p role="alert" className="field-error">{error}</p> : null}
    </div>
  );
}
