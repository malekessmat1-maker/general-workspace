"use client";

import { Check, Loader2, Plug } from "lucide-react";
import { useEffect, useState } from "react";
import { connectHref, useSocial } from "./useSocial";
import { humanError } from "@/lib/ui/human-error";

const ERRORS: Record<string, string> = {
  expired: "That sign-in took too long or was opened in another browser. Try connecting again.",
  denied: "You cancelled the connection. Nothing was saved.",
  failed: "The platform didn't finish connecting. Try again in a moment.",
  unavailable: "That platform isn't available yet.",
};

/** Settings → Connected accounts. Hidden entirely when no platform is set up. */
export function ConnectedAccounts() {
  const { state, reload } = useSocial();
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const ok = q.get("connected");
    const err = q.get("social_error");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the result the platform redirected back with, once
    if (ok) setNote({ text: "Connected." });
    else if (err) setNote({ text: ERRORS[err] ?? ERRORS.failed, error: true });
  }, []);

  if (!state) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Loading…
      </p>
    );
  }
  if (!state.platforms.length) return <p className="text-sm text-muted">Connecting accounts isn’t available yet.</p>;

  async function disconnect(p: string) {
    setBusy(p);
    setNote(null);
    try {
      const res = await fetch(`/api/social/${p}`, { method: "DELETE" });
      const d = (await res.json().catch(() => ({}))) as { note?: string | null; error?: string };
      if (!res.ok) throw new Error(d.error ?? "Couldn’t disconnect. Try again.");
      setNote({ text: d.note ?? "Disconnected. Era no longer has access." });
      await reload();
    } catch (e) {
      setNote({ text: humanError(e), error: true });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div id="connected-accounts" className="space-y-3">
      {note && <p className={`text-sm ${note.error ? "text-danger" : "text-ink-2"}`} role="status">{note.text}</p>}
      <ul className="divide-y divide-line rounded-[var(--radius-md)] border border-line">
        {state.platforms.map((p) => {
          const a = state.accounts.find((x) => x.platform === p.id);
          return (
            <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              {a?.avatar_url ? <img src={a.avatar_url} alt="" className="size-8 rounded-full" /> : <span className="grid size-8 place-items-center rounded-full bg-surface-2"><Plug className="size-4 text-muted" aria-hidden /></span>}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-ink">
                  {p.name}
                  {a && <span className="ml-2 inline-flex items-center gap-1 text-xs font-normal text-muted"><Check className="size-3" aria-hidden /> {a.account_name}</span>}
                </p>
                <p className="text-xs text-muted">{p.purpose}</p>
              </div>
              {a ? (
                <button type="button" onClick={() => void disconnect(p.id)} disabled={busy !== null} className="inline-flex h-9 items-center rounded-full border border-line px-4 text-sm disabled:opacity-60">
                  {busy === p.id ? "Disconnecting…" : "Disconnect"}
                </button>
              ) : (
                <a href={connectHref(p.id, "/settings?tab=accounts")} className="inline-flex h-9 items-center rounded-full bg-ink px-4 text-sm font-medium text-bg">Connect</a>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted">Era only uses what you choose: it never posts unless you press Post. Disconnecting removes Era’s access and deletes the saved sign-in.</p>
    </div>
  );
}
