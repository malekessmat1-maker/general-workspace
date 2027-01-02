"use client";
import { useState } from "react";
import { BellRing, CheckCircle2, Loader2, Smartphone } from "lucide-react";
import { useApi } from "@/components/portal/useApi";

/**
 * Admin → Notifications: connect a free Telegram bot so every order, upload, revision request and
 * message pings the team's phones. The bot token is typed here by the admin and stored in the database.
 */
export function PhoneAlerts({ bot, hasToken, connected, fromEnv }: { bot: string | null; hasToken: boolean; connected: boolean; fromEnv: boolean }) {
  const { call, busy, error } = useApi();
  const [token, setToken] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const btn = "inline-flex h-10 items-center gap-2 rounded-full px-4 text-[12.5px] font-medium disabled:opacity-60";
  const step = "grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ink font-mono text-[11px] text-white";
  return (
    <section aria-labelledby="phone-alerts" className="mb-6 rounded-[22px] bg-white p-5 hairline">
      <h2 id="phone-alerts" className="flex items-center gap-2 text-[15px] font-medium">
        <Smartphone size={16} className="text-crimson" aria-hidden="true" /> Phone alerts
        {connected && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11.5px] text-emerald-700">
            <CheckCircle2 size={12} /> On
          </span>
        )}
      </h2>
      <p className="mt-1 max-w-2xl text-[13px] text-stone">
        Get a message on your phone for every new order, upload, revision request and client message — free, through the Telegram app.
      </p>

      {fromEnv ? (
        <p className="mt-3 text-[13px]">Telegram is set up in Cloudflare.</p>
      ) : (
        <ol className="mt-4 space-y-4 text-[13px]">
          <li className="flex gap-3">
            <span className={step}>1</span>
            <div>
              In Telegram, open <span className="font-medium">@BotFather</span>, send <span className="font-mono">/newbot</span>, and pick any name (e.g. “POWER Alerts”). It replies with a
              token — paste it here:
              <form
                className="mt-2 flex flex-wrap items-center gap-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setNote(null);
                  const r = await call("/api/admin/notifications", "POST", { telegramToken: token.trim() });
                  if (r) {
                    setToken("");
                    setNote(`Bot @${r.bot} saved. Now do step 2.`);
                  }
                }}
              >
                <label htmlFor="tg-token" className="sr-only">
                  Bot token
                </label>
                <input
                  id="tg-token"
                  type="password"
                  autoComplete="off"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder={hasToken ? `Saved (@${bot}) — paste a new token to replace it` : "123456789:AAF…"}
                  className="h-10 w-80 rounded-full bg-paper px-4 font-mono text-[13px] hairline focus:outline-none focus:ring-2 focus:ring-crimson/40"
                />
                <button type="submit" disabled={busy || !token.trim()} className={`${btn} bg-ink text-white`}>
                  Save token
                </button>
              </form>
            </div>
          </li>
          <li className="flex gap-3">
            <span className={step}>2</span>
            <div>
              Open your bot{bot ? <> (<a className="font-medium text-crimson underline" href={`https://t.me/${bot}`} target="_blank" rel="noreferrer">t.me/{bot}</a>)</> : null} and press{" "}
              <span className="font-medium">Start</span>. Then:
              <div className="mt-2">
                <button
                  type="button"
                  disabled={busy || !hasToken}
                  onClick={async () => {
                    setNote(null);
                    if (await call("/api/admin/notifications", "POST", { telegramConnect: true })) setNote("Connected — Telegram just sent you a confirmation.");
                  }}
                  className={`${btn} bg-ink text-white`}
                >
                  Connect my phone
                </button>
              </div>
            </div>
          </li>
          <li className="flex gap-3">
            <span className={step}>3</span>
            <div>
              Want the whole team to get alerts? Add the bot to a Telegram group, send a message in the group, and press “Connect my phone” again.
            </div>
          </li>
        </ol>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {connected && (
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setNote(null);
              if (await call("/api/admin/notifications", "POST", { test: true })) setNote("Test alert sent — check your phone.");
            }}
            className={`${btn} bg-crimson text-white`}
          >
            {busy ? <Loader2 size={14} className="animate-spin" /> : <BellRing size={14} />} Send a test alert
          </button>
        )}
        {hasToken && !fromEnv && (
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setNote(null);
              if (await call("/api/admin/notifications", "POST", { telegramToken: "" })) setNote("Phone alerts turned off.");
            }}
            className={`${btn} hairline hover:bg-paper`}
          >
            Turn off
          </button>
        )}
      </div>
      {note && (
        <p className="mt-2 text-[12.5px] text-emerald-700" role="status">
          {note}
        </p>
      )}
      {error && (
        <p className="mt-2 text-[12.5px] text-crimson" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
