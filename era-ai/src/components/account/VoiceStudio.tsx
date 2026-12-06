"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Clock, Loader2, Mic, Square, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { speechTenths } from "@/lib/epoch/pricing";
import { creditsLabel } from "@/lib/claude/credits";

type Voice = { id: number; voice_name: string; language: string; status: string; verified: boolean; reason?: string | null; created_at: string; revoked_at?: string | null };
type Job = { id: string; kind: string; status: string; progress: number | null; error: string | null; resumed?: boolean; hasResult: boolean; playable?: boolean; verified?: boolean; credits: number; refunded: boolean };
type Language = { code: string; name: string; voice_clone?: boolean };
type Script = { voiceName: string; language: string; script: string; challenge: string; tips: string | null };

const POLL_MS = 4000;
const MAX_RECORD_SECONDS = 20;
/** Types Epoch accepts, in order of preference (Chrome/Firefox record WebM, Safari MP4). */
const RECORDING_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];

async function readError(res: Response): Promise<string> {
  const d = (await res.json().catch(() => ({}))) as { error?: string };
  return d.error ?? "That didn’t work. Please try again.";
}

async function fetchVoices(): Promise<{ voices: Voice[]; jobs: Job[] } | { error: string }> {
  try {
    const res = await fetch("/api/epoch/voices", { cache: "no-store" });
    if (!res.ok) return { error: await readError(res) };
    return (await res.json()) as { voices: Voice[]; jobs: Job[] };
  } catch {
    return { error: "We couldn't reach the server. Check your connection and try again." };
  }
}

/**
 * Your voice, cloned by Era's engine (feature `voice`): read a short consent script aloud, Era checks it's a fresh
 * recording of that script, and the voice can then speak and dub your videos. Only your own voice may be cloned.
 * Rendered only when the feature is available; every call goes through Era's server.
 */
export function VoiceStudio({ languagesAvailable }: { languagesAvailable: boolean }) {
  const [voices, setVoices] = useState<Voice[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pending, setPending] = useState<Job | null>(null);

  const apply = useCallback((d: { voices: Voice[]; jobs: Job[] } | { error: string }) => {
    if ("error" in d) return setLoadError(d.error);
    setVoices(d.voices);
    setLoadError(null);
    setPending(d.jobs.find((j) => j.status === "running" || j.status === "preparing") ?? null);
  }, []);
  const load = useCallback(() => fetchVoices().then(apply), [apply]);

  useEffect(() => {
    fetchVoices().then(apply);
  }, [apply]);

  // A voice being verified: follow its job (a webhook updates it; the server asks Epoch only when it hasn't heard).
  useEffect(() => {
    if (!pending) return;
    let stopped = false;
    const timer = setInterval(async () => {
      const res = await fetch(`/api/epoch/jobs/${pending.id}`, { cache: "no-store" }).catch(() => null);
      if (!res?.ok || stopped) return;
      const d = (await res.json()) as { job: Job };
      if (d.job.status === "succeeded" || d.job.status === "failed") {
        setPending(null);
        void load();
      }
    }, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [pending, load]);

  const usable = (voices ?? []).filter((v) => v.verified && !v.revoked_at);

  return (
    <div className="space-y-10">
      <div className="frame bg-surface p-5 text-sm text-ink-2">
        <p className="font-medium text-ink">Only your own voice</p>
        <p className="mt-1">
          You can clone your own voice only — never someone else’s. You prove it by reading a short script with four code words
          aloud, right now, in your own voice. Era’s engine checks the recording matches the script before the voice can be used.
          Deleting a voice withdraws your consent: it can’t be used again and its recording is deleted.
        </p>
      </div>

      <NewVoice languagesAvailable={languagesAvailable} onCreated={(job) => { setPending(job); void load(); }} />

      <section>
        <h3 className="font-display text-lg font-semibold tracking-tight">Your voices</h3>
        {loadError && <p role="alert" className="mt-3 text-sm text-danger">{loadError}</p>}
        {voices === null && !loadError ? (
          <p className="mt-3 flex items-center gap-2 text-sm text-muted"><Loader2 className="size-4 animate-spin" aria-hidden /> Loading…</p>
        ) : voices && voices.filter((v) => !v.revoked_at).length === 0 ? (
          <p className="mt-3 text-sm text-muted">No voices yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {(voices ?? []).filter((v) => !v.revoked_at).map((v) => (
              <VoiceRow key={v.id} voice={v} verifying={Boolean(pending) && !v.verified && v.status !== "failed"} onDeleted={load} />
            ))}
          </ul>
        )}
      </section>

      {usable.length > 0 && <Speak voices={usable} />}
    </div>
  );
}

function VoiceRow({ voice, verifying, onDeleted }: { voice: Voice; verifying: boolean; onDeleted: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function remove() {
    if (!window.confirm(`Delete “${voice.voice_name}”? This withdraws your consent: the voice can’t be used again and its recording is deleted.`)) return;
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/epoch/voices/${voice.id}`, { method: "DELETE" }).catch(() => null);
    setBusy(false);
    if (res && (res.ok || res.status === 404)) onDeleted();
    else setError(res ? await readError(res) : "We couldn't reach the server.");
  }
  const failed = !voice.verified && (voice.status === "failed" || voice.status === "rejected");
  return (
    <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="font-medium">{voice.voice_name} <span className="font-mono text-xs uppercase text-muted">{voice.language}</span></p>
        <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted">
          {voice.verified ? (
            <><CheckCircle2 className="size-4 text-success" aria-hidden /> Verified — ready to use</>
          ) : failed ? (
            <><AlertCircle className="size-4 text-danger" aria-hidden /> Not verified{voice.reason ? `: ${voice.reason}` : ""}. Delete it and record again.</>
          ) : (
            <>{verifying ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Clock className="size-4" aria-hidden />} Checking your recording…</>
          )}
        </p>
        {error && <p role="alert" className="mt-1 text-sm text-danger">{error}</p>}
      </div>
      <Button type="button" variant="ghost" onClick={remove} disabled={busy} aria-label={`Delete voice ${voice.voice_name}`}>
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Trash2 className="size-4" aria-hidden />} Delete
      </Button>
    </li>
  );
}

function NewVoice({ languagesAvailable, onCreated }: { languagesAvailable: boolean; onCreated: (job: Job | null) => void }) {
  const [name, setName] = useState("My voice");
  const [language, setLanguage] = useState("en");
  const [languages, setLanguages] = useState<Language[] | null>(null);
  const [script, setScript] = useState<Script | null>(null);
  const [own, setOwn] = useState(false);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [clip, setClip] = useState<{ blob: Blob; url: string } | null>(null);
  const [busy, setBusy] = useState<null | "script" | "upload">(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!languagesAvailable) return;
    fetch("/api/epoch/languages")
      .then((r) => (r.ok ? r.json() : { languages: [] }))
      .then((d: { languages: Language[] }) => setLanguages(d.languages.filter((l) => l.voice_clone)))
      .catch(() => setLanguages([]));
  }, [languagesAvailable]);

  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
    recorder.current?.stream.getTracks().forEach((t) => t.stop());
  }, []);
  useEffect(() => () => {
    if (clip) URL.revokeObjectURL(clip.url);
  }, [clip]);

  async function getScript() {
    setBusy("script");
    setError(null);
    setDone(null);
    setClip(null);
    const res = await fetch(`/api/epoch/voices/consent-script?${new URLSearchParams({ name: name.trim(), language })}`, { cache: "no-store" }).catch(() => null);
    setBusy(null);
    if (!res?.ok) return setError(res ? await readError(res) : "We couldn't reach the server.");
    setScript((await res.json()) as Script);
  }

  async function startRecording() {
    setError(null);
    setClip(null);
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) return setError("This browser can't record audio. Try Chrome, Edge, Firefox or Safari.");
    const type = RECORDING_TYPES.find((t) => MediaRecorder.isTypeSupported(t));
    if (!type) return setError("This browser can't record in a format Era accepts. Try another browser.");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch {
      return setError("Allow the microphone to record your voice.");
    }
    const chunks: Blob[] = [];
    const rec = new MediaRecorder(stream, { mimeType: type });
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      if (timer.current) clearInterval(timer.current);
      setRecording(false);
      const blob = new Blob(chunks, { type: type.split(";")[0] });
      if (blob.size) setClip({ blob, url: URL.createObjectURL(blob) });
    };
    recorder.current = rec;
    rec.start(250);
    setSeconds(0);
    setRecording(true);
    const started = Date.now();
    timer.current = setInterval(() => {
      const s = Math.floor((Date.now() - started) / 1000);
      setSeconds(s);
      if (s >= MAX_RECORD_SECONDS && rec.state === "recording") rec.stop();
    }, 250);
  }

  function stopRecording() {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }

  async function upload() {
    if (!clip || !script) return;
    setBusy("upload");
    setError(null);
    const res = await fetch("/api/epoch/voices", { method: "POST", headers: { "Content-Type": clip.blob.type, "X-Voice-Challenge": script.challenge }, body: clip.blob }).catch(() => null);
    setBusy(null);
    if (!res?.ok) return setError(res ? await readError(res) : "We couldn't reach the server.");
    const d = (await res.json()) as { job: Job | null };
    setScript(null);
    setClip(null);
    setOwn(false);
    setDone("Thanks — your recording is being checked. It usually takes under a minute.");
    onCreated(d.job);
  }

  return (
    <section className="frame bg-surface p-5">
      <h3 className="font-display text-lg font-semibold tracking-tight">Add your voice</h3>
      {!script ? (
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="flex-1 text-sm">
            <span className="text-muted">Name</span>
            <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-md border border-line bg-bg px-3 py-2" />
          </label>
          {languagesAvailable && languages && languages.length > 0 && (
            <label className="text-sm">
              <span className="text-muted">Language you’ll read in</span>
              <select value={language} onChange={(e) => setLanguage(e.target.value)} className="mt-1 block w-full rounded-md border border-line bg-bg px-3 py-2">
                {languages.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
              </select>
            </label>
          )}
          <Button type="button" variant="ink" onClick={getScript} disabled={busy !== null || !name.trim()}>
            {busy === "script" ? "Getting it…" : "Get my script"}
          </Button>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <blockquote className="rounded-md border border-line bg-bg p-4 font-display text-xl leading-snug">{script.script}</blockquote>
          <p className="text-sm text-muted">{script.tips ?? "Read it in a quiet room, in your normal voice, about 10 seconds."}</p>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={own} onChange={(e) => setOwn(e.target.checked)} className="mt-1" />
            <span>This is my own voice, and I’m recording it myself so Era can make a voice only I can use.</span>
          </label>
          <div className="flex flex-wrap items-center gap-3">
            {recording ? (
              <Button type="button" variant="ink" onClick={stopRecording}><Square className="size-4" aria-hidden /> Stop ({seconds}s)</Button>
            ) : (
              <Button type="button" variant={clip ? "outline" : "ink"} onClick={startRecording} disabled={!own || busy !== null}>
                <Mic className="size-4" aria-hidden /> {clip ? "Record again" : "Start recording"}
              </Button>
            )}
            {clip && !recording && (
              <>
                <audio controls src={clip.url} className="h-10" />
                <Button type="button" variant="primary" onClick={upload} disabled={!own || busy !== null}>
                  {busy === "upload" ? <><Loader2 className="size-4 animate-spin" aria-hidden /> Uploading…</> : "Use this recording"}
                </Button>
              </>
            )}
            <button type="button" className="text-sm text-muted underline" onClick={() => { setScript(null); setClip(null); }} disabled={recording || busy !== null}>Cancel</button>
          </div>
          {recording && <p role="status" className="text-sm text-muted">Recording… it stops by itself after {MAX_RECORD_SECONDS} seconds.</p>}
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
      {done && <p role="status" className="mt-3 text-sm text-ink-2">{done}</p>}
    </section>
  );
}

function Speak({ voices }: { voices: Voice[] }) {
  const [voiceId, setVoiceId] = useState(voices[0].id);
  const [text, setText] = useState("");
  const [job, setJob] = useState<Job | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const voice = voices.find((v) => v.id === voiceId) ?? voices[0];
  const cost = creditsLabel(speechTenths(text));

  useEffect(() => {
    if (!job || job.status === "succeeded" || job.status === "failed") return;
    const t = setInterval(async () => {
      const res = await fetch(`/api/epoch/jobs/${job.id}`, { cache: "no-store" }).catch(() => null);
      if (res?.ok) setJob(((await res.json()) as { job: Job }).job);
    }, POLL_MS);
    return () => clearInterval(t);
  }, [job]);

  async function speak() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/epoch/voices/${voice.id}/speech`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, language: voice.language }) }).catch(() => null);
    setBusy(false);
    if (!res) return setError("We couldn't reach the server.");
    const d = (await res.json().catch(() => ({}))) as { job?: Job; error?: string };
    if (d.job) setJob(d.job);
    if (!res.ok) setError(d.job?.error ?? d.error ?? "That didn’t work.");
  }

  return (
    <section className="frame bg-surface p-5">
      <h3 className="font-display text-lg font-semibold tracking-tight">Say something in your voice</h3>
      <div className="mt-4 space-y-3">
        {voices.length > 1 && (
          <select value={voiceId} onChange={(e) => setVoiceId(Number(e.target.value))} aria-label="Voice" className="rounded-md border border-line bg-bg px-3 py-2 text-sm">
            {voices.map((v) => <option key={v.id} value={v.id}>{v.voice_name}</option>)}
          </select>
        )}
        <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={5000} rows={3} aria-label="Text to speak" placeholder="Type what your voice should say…" className="w-full rounded-md border border-line bg-bg px-3 py-2 text-sm" />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="ink" onClick={speak} disabled={busy || !text.trim()}>{busy ? "Starting…" : "Speak"}</Button>
          <span className="text-sm text-muted">{text.trim() ? `${cost} · refunded if it fails` : ""}</span>
        </div>
        {job && <JobLine job={job} label="Speech" />}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      </div>
    </section>
  );
}

export function JobLine({ job, label }: { job: Job; label: string }) {
  if (job.status === "succeeded" && job.playable) {
    // preload="none": the browser asks Era for the audio only when play is pressed; Era fetches a fresh link each time
    return (
      <div className="space-y-1">
        <p className="flex items-center gap-2 text-sm"><CheckCircle2 className="size-4 text-success" aria-hidden /> {label} ready.</p>
        <audio controls preload="none" src={`/api/epoch/jobs/${job.id}/audio`} className="h-10 w-full max-w-md" />
      </div>
    );
  }
  if (job.status === "succeeded") {
    return (
      <p className="flex flex-wrap items-center gap-2 text-sm">
        <CheckCircle2 className="size-4 text-success" aria-hidden /> {label} ready.
        {job.hasResult && <a className="font-medium underline underline-offset-4" href={`/api/epoch/jobs/${job.id}/download`} target="_blank" rel="noreferrer">Open</a>}
      </p>
    );
  }
  if (job.status === "failed") {
    return <p role="alert" className="flex items-center gap-2 text-sm text-danger"><AlertCircle className="size-4" aria-hidden /> {job.error ?? `${label} failed.`}{job.refunded ? " Your credits were returned." : ""}</p>;
  }
  const pct = Math.round((job.progress ?? 0) * 100);
  return (
    <p role="status" aria-live="polite" className="flex items-center gap-2 text-sm text-muted">
      <Loader2 className="size-4 animate-spin" aria-hidden /> {job.status === "preparing" ? `Preparing ${label.toLowerCase()}…` : job.resumed ? "Resuming…" : `${label} in progress${pct ? ` — ${pct}%` : "…"}`}
    </p>
  );
}

export type { Job as EpochUiJob };
