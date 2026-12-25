"use client";
import { useState } from "react";
import { CheckCircle2, Copy, Loader2, Mail, Send } from "lucide-react";
import { useApi } from "@/components/portal/useApi";

/** Admin → Emails: Google client (also used for "Sign in with Google") → Connect Gmail → test. */
export function EmailSetup({
  hasClient,
  connected,
  sender,
  clientFromEnv,
  redirectUri,
  origin,
}: {
  hasClient: boolean;
  connected: boolean;
  sender: string | null;
  clientFromEnv: boolean;
  redirectUri: string;
  origin: string;
}) {
  const { call, busy, error } = useApi();
  const [cid, setCid] = useState("");
  const [secret, setSecret] = useState("");
  const [to, setTo] = useState("");
  const [appPass, setAppPass] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const btn = "inline-flex h-10 items-center gap-2 rounded-full px-4 text-[12.5px] font-medium disabled:opacity-60";
  const step = "grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ink font-mono text-[11px] text-white";
  const input = "h-10 rounded-full bg-paper px-4 font-mono text-[12.5px] hairline focus:outline-none focus:ring-2 focus:ring-crimson/40";
  const copy = (s: string) => navigator.clipboard?.writeText(s).then(() => setNote("Copied."));

  return (
    <section aria-labelledby="email-setup" className="rounded-[22px] bg-white p-5 hairline">
      <h2 id="email-setup" className="flex items-center gap-2 text-[15px] font-medium">
        <Mail size={16} className="text-crimson" aria-hidden="true" /> Automatic emails & Google sign-in
        {connected ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11.5px] text-emerald-700">
            <CheckCircle2 size={12} /> On{sender ? ` · ${sender}` : ""}
          </span>
        ) : (
          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11.5px] text-amber-800">Not connected yet</span>
        )}
      </h2>

      <div className="mt-4 rounded-2xl bg-paper p-4 text-[13px]">
        <p className="font-medium">Automatic emails — Gmail app password (quickest)</p>
        <p className="mt-1 text-stone">
          Signed in as contact@powerstudios.online, open{" "}
          <a className="font-medium text-crimson underline" href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer">myaccount.google.com/apppasswords</a>, create one called “POWER
          website” and paste the 16 letters here.
        </p>
        <form
          className="mt-3 flex flex-wrap items-center gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            setNote(null);
            if (await call("/api/admin/emails", "POST", { smtpUser: "contact@powerstudios.online", smtpPass: appPass })) {
              setAppPass("");
              setNote("App password saved — send a test email below.");
            }
          }}
        >
          <input aria-label="Gmail app password" type="password" autoComplete="off" value={appPass} onChange={(e) => setAppPass(e.target.value)} placeholder={connected ? "Saved — paste a new one to replace" : "abcd efgh ijkl mnop"} className={`${input} w-64`} />
          <button type="submit" disabled={busy || !appPass.trim()} className={`${btn} bg-ink text-white`}>
            Save app password
          </button>
        </form>
      </div>
      <p className="mt-5 text-[13px] font-medium">Sign in with Google (and the alternative Gmail connection)</p>
      <ol className="mt-3 space-y-5 text-[13px]">
        <li className="flex gap-3">
          <span className={step}>1</span>
          <div className="min-w-0">
            <p>
              In <a className="font-medium text-crimson underline" href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer">Google Cloud → Credentials</a> (signed in as
              contact@powerstudios.online): set up the <span className="font-medium">OAuth consent screen</span> (External, app name “POWER Studios”), enable the{" "}
              <a className="font-medium text-crimson underline" href="https://console.cloud.google.com/apis/library/gmail.googleapis.com" target="_blank" rel="noreferrer">Gmail API</a>, then{" "}
              <span className="font-medium">Create credentials → OAuth client ID → Web application</span> with:
            </p>
            <div className="mt-2 grid gap-1.5 text-[12.5px]">
              {[
                ["Authorized JavaScript origin", origin],
                ["Authorized redirect URI", redirectUri],
              ].map(([k, v]) => (
                <div key={k} className="flex flex-wrap items-center gap-2">
                  <span className="text-stone">{k}:</span>
                  <code className="rounded-lg bg-paper px-2 py-1 hairline">{v}</code>
                  <button type="button" onClick={() => copy(v)} className="text-stone hover:text-ink" aria-label={`Copy ${k}`}>
                    <Copy size={13} />
                  </button>
                </div>
              ))}
            </div>
            {clientFromEnv ? (
              <p className="mt-2 text-stone">Client ID and secret are set in Cloudflare.</p>
            ) : (
              <form
                className="mt-3 flex flex-wrap items-center gap-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setNote(null);
                  if (await call("/api/admin/emails", "POST", { clientId: cid, clientSecret: secret })) {
                    setCid("");
                    setSecret("");
                    setNote("Saved. Google sign-in is on — now connect Gmail (step 2).");
                  }
                }}
              >
                <input aria-label="Client ID" value={cid} onChange={(e) => setCid(e.target.value)} placeholder={hasClient ? "Saved — paste to replace (Client ID)" : "Client ID …apps.googleusercontent.com"} className={`${input} w-80`} />
                <input aria-label="Client secret" type="password" autoComplete="off" value={secret} onChange={(e) => setSecret(e.target.value)} placeholder="Client secret" className={`${input} w-56`} />
                <button type="submit" disabled={busy || !cid || !secret} className={`${btn} bg-ink text-white`}>
                  Save
                </button>
              </form>
            )}
          </div>
        </li>
        <li className="flex gap-3">
          <span className={step}>2</span>
          <div>
            <p>Connect the mailbox the emails are sent from. Choose <span className="font-medium">contact@powerstudios.online</span> and allow “Send email on your behalf”.</p>
            <a href="/api/admin/gmail/connect" aria-disabled={!hasClient} className={`${btn} mt-2 bg-ink text-white ${hasClient ? "" : "pointer-events-none opacity-50"}`}>
              {connected ? "Reconnect Gmail" : "Connect Gmail"}
            </a>
          </div>
        </li>
        <li className="flex gap-3">
          <span className={step}>3</span>
          <div>
            <p>Send yourself a test.</p>
            <form
              className="mt-2 flex flex-wrap items-center gap-2"
              onSubmit={async (e) => {
                e.preventDefault();
                setNote(null);
                if (await call("/api/admin/emails", "POST", { testTo: to })) setNote(`Test email sent to ${to}.`);
              }}
            >
              <input aria-label="Send test to" type="email" value={to} onChange={(e) => setTo(e.target.value)} placeholder="you@example.com" className={`${input} w-64`} />
              <button type="submit" disabled={busy || !connected || !to} className={`${btn} bg-crimson text-white`}>
                {busy ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} Send test email
              </button>
              {connected && (
                <button type="button" disabled={busy} onClick={async () => (await call("/api/admin/emails", "POST", { disconnect: true })) && setNote("Gmail disconnected.")} className={`${btn} hairline hover:bg-paper`}>
                  Disconnect
                </button>
              )}
            </form>
          </div>
        </li>
      </ol>
      {note && (
        <p className="mt-3 text-[12.5px] text-emerald-700" role="status">
          {note}
        </p>
      )}
      {error && (
        <p className="mt-3 text-[12.5px] text-crimson" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
