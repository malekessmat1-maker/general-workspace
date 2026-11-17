"use client";
import { useState } from "react";
import { BellRing, Loader2, Smartphone } from "lucide-react";
import { useApi } from "@/components/portal/useApi";

/** Admin → Notifications: connect the free ntfy phone app so every order, upload, revision and message pings the team's phones. */
export function PhoneAlerts({ topic, fromEnv }: { topic: string | null; fromEnv: boolean }) {
  const { call, busy, error } = useApi();
  const [value, setValue] = useState(topic ?? "");
  const [note, setNote] = useState<string | null>(null);
  const suggest = () => `power-alerts-${Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 10)}`;
  return (
    <section aria-labelledby="phone-alerts" className="mb-6 rounded-[22px] bg-white p-5 hairline">
      <h2 id="phone-alerts" className="flex items-center gap-2 text-[15px] font-medium">
        <Smartphone size={16} className="text-crimson" aria-hidden="true" /> Phone alerts
      </h2>
      <p className="mt-1 max-w-2xl text-[13px] text-stone">
        Get a phone notification for every new order, upload, revision request and message. Free: install the <span className="font-medium text-ink">ntfy</span> app (iPhone or Android), tap
        “+”, and subscribe to the topic below. Anyone on the team who subscribes to the same topic gets the alerts too — keep the topic private.
      </p>
      {fromEnv ? (
        <p className="mt-3 text-[13px]">
          Topic (set in Cloudflare): <span className="font-mono font-medium">{topic}</span>
        </p>
      ) : (
        <form
          className="mt-3 flex flex-wrap items-center gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            setNote(null);
            if (await call("/api/admin/notifications", "POST", { topic: value.trim() })) setNote(value.trim() ? "Saved. Subscribe to this topic in the ntfy app." : "Phone alerts turned off.");
          }}
        >
          <label htmlFor="ntfy-topic" className="sr-only">
            ntfy topic
          </label>
          <input
            id="ntfy-topic"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="e.g. power-alerts-7k2m9x"
            className="h-10 w-72 rounded-full bg-paper px-4 font-mono text-[13px] hairline focus:outline-none focus:ring-2 focus:ring-crimson/40"
          />
          {!value && (
            <button type="button" onClick={() => setValue(suggest())} className="h-10 rounded-full px-4 text-[12.5px] font-medium hairline hover:bg-paper">
              Make a private topic
            </button>
          )}
          <button type="submit" disabled={busy} className="h-10 rounded-full bg-ink px-4 text-[12.5px] font-medium text-white disabled:opacity-60">
            Save topic
          </button>
        </form>
      )}
      {topic && (
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setNote(null);
            if (await call("/api/admin/notifications", "POST", { test: true })) setNote("Test alert sent — check your phone.");
          }}
          className="mt-3 inline-flex h-10 items-center gap-2 rounded-full bg-crimson px-4 text-[12.5px] font-medium text-white disabled:opacity-60"
        >
          {busy ? <Loader2 size={14} className="animate-spin" /> : <BellRing size={14} />} Send a test alert
        </button>
      )}
      {note && <p className="mt-2 text-[12.5px] text-emerald-700" role="status">{note}</p>}
      {error && <p className="mt-2 text-[12.5px] text-crimson" role="alert">{error}</p>}
    </section>
  );
}
