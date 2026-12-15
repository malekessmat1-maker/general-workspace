"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Languages, Loader2 } from "lucide-react";
import { JobLine, type EpochUiJob } from "@/components/account/VoiceStudio";
import { dubTenths } from "@/lib/epoch/pricing";
import { creditsLabel } from "@/lib/claude/credits";

type State = { jobs: EpochUiJob[]; canExport: boolean; engineFirst?: boolean; canDub: boolean; dubSeconds: number | null; lipsync: boolean; dubUpgrade?: string | null; lipsyncUpgrade?: string | null };
type Voice = { id: number; voice_name: string; verified: boolean; revoked_at?: string | null };
type Language = { code: string; name: string; dub?: boolean; lip_sync?: boolean };
type Job = EpochUiJob & { kind: string; language: string | null; lipsync: boolean };

const POLL_MS = 5000;

async function fetchState(jobId: string): Promise<State | null> {
  const res = await fetch(`/api/epoch/jobs?sourceJobId=${jobId}`, { cache: "no-store" }).catch(() => null);
  return res?.ok ? ((await res.json()) as State) : null;
}

/**
 * Under a finished plan, when the customer has Epoch features: dub the video into another language in their own
 * cloned voice (optionally lip-synced), and export it with Era's engine as an option next to Era's own render
 * (which stays the default, above). Renders nothing unless something here is available. The page only passes
 * `features` when Epoch is configured and on for this customer, so without it this component never mounts.
 */
export function EpochTools({ jobId, features }: { jobId: string; features: readonly string[] }) {
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => fetchState(jobId).then((s) => s && setState(s)), [jobId]);

  useEffect(() => {
    fetchState(jobId).then((s) => s && setState(s));
  }, [jobId]);

  const live = (state?.jobs ?? []).filter((j) => j.status === "preparing" || j.status === "running").map((j) => j.id).join(",");
  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => void load(), POLL_MS);
    return () => clearInterval(t);
  }, [live, load]);

  const exportWithEpoch = useCallback(async () => {
    setError(null);
    const res = await fetch("/api/epoch/exports", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jobId }) }).catch(() => null);
    if (!res) return setError("We couldn't reach the server.");
    if (!res.ok) setError(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "The export couldn't be started.");
    void load();
  }, [jobId, load]);

  // A cinematic edit: only Era's engine draws its frame, cards and grade, so its render starts on its own (once).
  const autoStarted = useRef(false);
  const engineFirst = Boolean(state?.engineFirst && features.includes("export"));
  const noExportYet = !(state?.jobs ?? []).some((j) => (j as Job).kind === "export");
  useEffect(() => {
    if (!engineFirst || !noExportYet || autoStarted.current) return;
    autoStarted.current = true;
    void exportWithEpoch();
  }, [engineFirst, noExportYet, exportWithEpoch]);

  if (!state || (!state.canExport && !state.canDub && !state.dubUpgrade && state.jobs.length === 0)) return null;
  const jobs = state.jobs as Job[];
  const exports = jobs.filter((j) => j.kind === "export");
  const dubs = jobs.filter((j) => j.kind === "dub");
  const finished = exports.find((j) => j.status === "succeeded" && j.hasResult);

  return (
    <div className="mt-3 space-y-3 rounded-2xl border border-line bg-surface px-4 py-3.5">
      {engineFirst && (
        <div>
          <p className="text-sm font-medium">Your cinematic edit</p>
          <p className="mt-0.5 text-xs text-muted">The frame, cards, titles and colour grade are drawn by Era’s engine. The quick preview above shows the cut and timing only. Included in this edit’s credits.</p>
          {finished ? (
            <video controls preload="metadata" src={`/api/epoch/jobs/${finished.id}/download`} className="mt-2 w-full max-w-xl rounded-xl border border-line bg-black" />
          ) : null}
          <div className="mt-2">
            {exports.length === 0 ? (
              <p role="status" className="flex items-center gap-2 text-sm text-muted"><Loader2 className="size-4 animate-spin" aria-hidden /> Starting the cinematic render…</p>
            ) : (
              exports.slice(0, 1).map((j) => <JobLine key={j.id} job={j} label="Cinematic render" />)
            )}
          </div>
        </div>
      )}
      {!engineFirst && features.includes("export") && (state.canExport || exports.length > 0) && (
        <div>
          <p className="text-sm font-medium">Export with Era’s engine <span className="text-xs font-normal text-muted">(beta, included in this edit’s credits)</span></p>
          {exports.length === 0 ? (
            <button type="button" onClick={() => void exportWithEpoch()} className="mt-2 inline-flex h-9 items-center rounded-full border border-line-strong px-4 text-sm font-medium">
              Export with Era’s engine
            </button>
          ) : (
            <div className="mt-2">{exports.slice(0, 1).map((j) => <JobLine key={j.id} job={j} label="Export" />)}</div>
          )}
        </div>
      )}
      {features.includes("dub") && state.dubUpgrade && !state.canDub && (
        <p className="text-sm text-ink-2">
          <span className="font-medium">Dub in your own voice.</span> {state.dubUpgrade.replace(/ at \/pricing/, "")}{" "}
          <a href="/pricing" className="font-medium underline underline-offset-4">See plans</a>
        </p>
      )}
      {features.includes("dub") && (state.canDub || dubs.length > 0) && (
        <div>
          {dubs.length > 0 && (
            <ul className="mb-2 space-y-1">
              {dubs.map((j) => <li key={j.id}><JobLine job={j} label={`Dub${j.language ? ` (${j.language})` : ""}${j.lipsync ? " with lip sync" : ""}`} /></li>)}
            </ul>
          )}
          {state.canDub && <DubForm jobId={jobId} seconds={state.dubSeconds ?? 0} lipsyncAvailable={state.lipsync} lipsyncUpgrade={state.lipsyncUpgrade ?? null} onStarted={load} />}
        </div>
      )}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}

function DubForm({ jobId, seconds, lipsyncAvailable, lipsyncUpgrade, onStarted }: { jobId: string; seconds: number; lipsyncAvailable: boolean; lipsyncUpgrade: string | null; onStarted: () => void }) {
  const [open, setOpen] = useState(false);
  const [voices, setVoices] = useState<Voice[] | null>(null);
  const [languages, setLanguages] = useState<Language[] | null>(null);
  const [voiceId, setVoiceId] = useState<number | null>(null);
  const [language, setLanguage] = useState("");
  const [lipsync, setLipsync] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || voices) return;
    Promise.all([
      fetch("/api/epoch/voices", { cache: "no-store" }).then((r) => (r.ok ? r.json() : { voices: [] })),
      fetch("/api/epoch/languages").then((r) => (r.ok ? r.json() : { languages: [] })),
    ])
      .then(([v, l]: [{ voices: Voice[] }, { languages: Language[] }]) => {
        const ready = v.voices.filter((x) => x.verified && !x.revoked_at);
        setVoices(ready);
        setVoiceId(ready[0]?.id ?? null);
        const dub = l.languages.filter((x) => x.dub);
        setLanguages(dub);
        setLanguage(dub[0]?.code ?? "");
      })
      .catch(() => setError("We couldn't load your voices and languages."));
  }, [open, voices]);

  const lang = languages?.find((l) => l.code === language);
  const lipOk = lipsyncAvailable && lang?.lip_sync !== false;
  const useLip = lipsync && lipOk;
  const cost = creditsLabel(dubTenths(seconds, useLip));

  async function start() {
    if (voiceId === null || !language) return;
    setBusy(true);
    setError(null);
    const res = await fetch("/api/epoch/dubs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId, voiceId, language, lipsync: useLip, confirmOwnFace: useLip && consent, requestId: `dub_${crypto.randomUUID().replace(/-/g, "")}` }),
    }).catch(() => null);
    setBusy(false);
    if (!res) return setError("We couldn't reach the server.");
    if (!res.ok) return setError(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "The dub couldn't be started.");
    setOpen(false);
    onStarted();
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong px-4 text-sm font-medium">
        <Languages className="size-4" aria-hidden /> Dub in my voice
      </button>
    );
  }
  return (
    <div className="space-y-3 text-sm">
      <p className="font-medium">Dub this video into another language, in your own voice</p>
      {!voices || !languages ? (
        error ? null : <p className="flex items-center gap-2 text-muted"><Loader2 className="size-4 animate-spin" aria-hidden /> Loading…</p>
      ) : voices.length === 0 ? (
        <p className="text-muted">You need a verified voice first. <a href="/voice" className="font-medium underline underline-offset-4">Add your voice</a></p>
      ) : (
        <>
          <div className="flex flex-col gap-2 sm:flex-row">
            <select value={voiceId ?? ""} onChange={(e) => setVoiceId(Number(e.target.value))} aria-label="Your voice" className="rounded-md border border-line bg-bg px-3 py-2">
              {voices.map((v) => <option key={v.id} value={v.id}>{v.voice_name}</option>)}
            </select>
            <select value={language} onChange={(e) => setLanguage(e.target.value)} aria-label="Language" className="rounded-md border border-line bg-bg px-3 py-2">
              {languages.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
            </select>
          </div>
          {lipOk && (
            <label className="flex items-start gap-2">
              <input type="checkbox" checked={lipsync} onChange={(e) => { setLipsync(e.target.checked); if (!e.target.checked) setConsent(false); }} className="mt-1" />
              <span>Lip sync — the mouth on screen follows the new words</span>
            </label>
          )}
          {!lipsyncAvailable && lipsyncUpgrade && <p className="text-muted">{lipsyncUpgrade.replace(/ at \/pricing/, "")}</p>}
          {useLip && (
            <label className="flex items-start gap-2 rounded-md border border-line bg-bg p-3">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />
              <span>This is me on screen, or I have their written consent</span>
            </label>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => void start()} disabled={busy || voiceId === null || !language || (useLip && !consent)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 font-medium text-bg disabled:opacity-50">
              {busy && <Loader2 className="size-4 animate-spin" aria-hidden />} Start dub
            </button>
            <span className="text-muted">{cost} · refunded if it fails</span>
            <button type="button" onClick={() => setOpen(false)} className="text-muted underline">Cancel</button>
          </div>
        </>
      )}
      {error && <p role="alert" className="text-danger">{error}</p>}
    </div>
  );
}
