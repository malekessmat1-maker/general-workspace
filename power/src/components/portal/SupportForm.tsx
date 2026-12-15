"use client";
import { useState } from "react";
import { Loader2, Send } from "lucide-react";
import { useApi } from "./useApi";

export function SupportForm({ projectId }: { projectId?: string }) {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [sent, setSent] = useState(false);
  const { call, busy, error } = useApi();
  if (sent)
    return (
      <div className="rounded-2xl bg-paper p-4 text-[13px]">
        <p className="font-medium">Request sent.</p>
        <p className="mt-1 text-stone">The POWER team will reply by email.</p>
        <button className="mt-3 text-[12px] underline underline-offset-4" onClick={() => setSent(false)}>Send another</button>
      </div>
    );
  return (
    <form
      className="space-y-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await call("/api/support", "POST", { projectId, subject, body })) {
          setSent(true);
          setSubject("");
          setBody("");
        }
      }}
    >
      <input value={subject} onChange={(e) => setSubject(e.target.value)} required minLength={3} maxLength={200} placeholder="Subject" aria-label="Subject" className="h-10 w-full rounded-full border border-line bg-paper px-4 text-[13px] outline-none focus:border-ink focus:bg-white" />
      <textarea value={body} onChange={(e) => setBody(e.target.value)} required minLength={5} maxLength={5000} rows={3} placeholder="How can we help?" aria-label="Message" className="w-full rounded-2xl border border-line bg-paper p-3 text-[13px] outline-none focus:border-ink focus:bg-white" />
      {error && <p className="text-[12px] text-crimson" role="alert">{error}</p>}
      <button disabled={busy} className="inline-flex h-9 items-center gap-2 rounded-full bg-ink px-4 text-[12px] font-medium text-white disabled:opacity-50">
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />} Send to POWER
      </button>
    </form>
  );
}
