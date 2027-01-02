"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { ConfirmButton } from "./ConfirmButton";
import { engine, typeOf, upload, type Status, type Voice } from "./engine";

const STATE: Record<string, string> = {
  pending_consent: "Waiting for you to read the permission aloud", verified: "Ready", revoked: "Permission withdrawn, recordings erased", rejected: "Not accepted",
};
const FILES = "audio/wav,audio/mpeg,audio/mp4,.wav,.mp3,.m4a";

/** The customer's own voice: spoken permission, use, withdrawal and deletion, against what the engine can really do. */
export function VoiceRoom() {
  const [status, setStatus] = useState<Status | null>(null);
  const [voices, setVoices] = useState<Voice[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("My voice");
  const [consent, setConsent] = useState<File | null>(null);
  const [sample, setSample] = useState<File | null>(null);
  const [said, setSaid] = useState("");

  const load = useCallback(async () => {
    const [s, v] = await Promise.all([engine<Status>("status"), engine<Voice[]>("voices")]);
    if (s.ok) setStatus(s.data);
    else setMessage(s.error);
    if (v.ok) setVoices(v.data);
  }, []);
  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  const own = status?.features.own_voice;
  const pending = voices?.find((v) => v.status === "pending_consent");

  async function run(work: () => Promise<string>) {
    setBusy(true);
    setMessage(await work());
    setBusy(false);
    void load();
  }
  const finish = () =>
    run(async () => {
      if (!pending || !consent || !sample) return "Add both recordings.";
      const ids: string[] = [];
      for (const f of [consent, sample]) {
        const r = await upload(f, () => {}, new AbortController().signal);
        if (!r.ok) return r.error;
        ids.push(r.data.upload_id);
      }
      const r = await engine(`voices/${pending.voice_id}/complete`, "POST", { consent_upload_id: ids[0], sample_upload_id: ids[1], sample_text: said });
      return r.ok ? "Your voice is ready. Ask an edit to “add my voice to the beginning”." : r.error;
    });
  const pick = (set: (f: File | null) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    if (f && !typeOf(f)) return setMessage("Use a WAV, MP3 or M4A recording.");
    set(f);
  };
  const field = "mt-2 block w-full rounded-[var(--radius-md)] border border-line-strong bg-raised p-3 text-base sm:text-sm";

  return (
    <div className="max-w-3xl">
      <Eyebrow code="VOICE">Voices and permissions</Eyebrow>
      <h1 className="t-h1 mt-5">Your voice is yours.</h1>
      <p className="t-lead mt-5 text-muted">
        Era can only speak in a voice after its owner reads a one-time permission aloud. You can withdraw it at any time, and the recordings are erased.
      </p>

      {own && !own.available ? (
        <div className="mt-10 rounded-[var(--radius-lg)] border border-line p-6" data-testid="voice-off">
          <p className="font-medium">Not available yet</p>
          <p className="mt-1 text-sm text-muted">{own.why}. Your edits keep your original voice, untouched.</p>
        </div>
      ) : own && !pending ? (
        <div className="mt-10 flex flex-wrap items-end gap-3">
          <label className="flex-1 text-sm">Name<input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} className={field} /></label>
          <Button disabled={busy || !name.trim()} onClick={() => void run(async () => { const r = await engine("voices", "POST", { display_name: name.trim() }); return r.ok ? "Read the permission below aloud and record it." : r.error; })}>Add my voice</Button>
        </div>
      ) : null}

      {pending && own?.available ? (
        <section className="mt-8 flex flex-col gap-5 rounded-[var(--radius-lg)] border border-line p-6">
          <div><h2 className="font-medium">1. Read this aloud and record it</h2><blockquote className="mt-3 border-s-2 border-accent ps-4 text-lg">{pending.consent_script}</blockquote></div>
          <label className="text-sm">The recording of the permission<input type="file" accept={FILES} onChange={pick(setConsent)} className={field} /></label>
          <label className="text-sm">2. A clear sample of you speaking, 5 to 15 seconds<input type="file" accept={FILES} onChange={pick(setSample)} className={field} /></label>
          <label className="text-sm">The exact words of the sample<textarea rows={2} dir="auto" value={said} maxLength={500} onChange={(e) => setSaid(e.target.value)} className={field} /></label>
          <Button className="self-start" disabled={busy || !consent || !sample || said.trim().length < 10} aria-busy={busy} onClick={() => void finish()}>Check and save</Button>
        </section>
      ) : null}

      {voices?.length ? (
        <ul className="mt-10 divide-y divide-line border-y border-line" data-testid="voices">
          {voices.map((v) => (
            <li key={v.voice_id} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <span className="text-sm"><span className="font-medium">Voice from {new Date(v.created_at * 1000).toLocaleDateString()}</span><span className="block text-muted">{STATE[v.status] ?? v.status}. Used {v.uses} {v.uses === 1 ? "time" : "times"}.</span></span>
              <span className="flex gap-2">
                {v.status === "verified" ? <ConfirmButton ask="Withdraw and erase" disabled={busy} onConfirm={() => void run(async () => { const r = await engine(`voices/${v.voice_id}`, "DELETE"); return r.ok ? "Permission withdrawn. The recordings are erased; a note that permission existed is kept." : r.error; })}>Withdraw permission</ConfirmButton> : null}
                <ConfirmButton ask="Delete everything" disabled={busy} onConfirm={() => void run(async () => { const r = await engine(`voices/${v.voice_id}?purge=true`, "DELETE"); return r.ok ? "Deleted, including the permission record." : r.error; })}>Delete</ConfirmButton>
              </span>
            </li>
          ))}
        </ul>
      ) : voices ? <p className="mt-8 text-sm text-muted">No voice is saved in your account.</p> : null}
      {message ? <p role="status" className="mt-4 text-sm">{message}</p> : null}
    </div>
  );
}
