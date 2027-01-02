"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";

type Side = { choice: "a" | "b"; label: string; sample?: string };
type Pair = { id: string; prompt: string; left: Side; right: Side };
type Summary = { profile_id: string; name: string; enabled?: boolean; temporary?: boolean; source?: string };
type Profile = {
  profile_id: string;
  name: string;
  enabled: boolean;
  temporary: boolean;
  expires_at: number | null;
  axes: Record<string, number>;
  answers: Record<string, string>;
  signals: number;
  source: string;
};

const AXIS_LABELS: Record<string, [string, string]> = {
  pace: ["Slow, airy", "Fast, tight"],
  energy: ["Calm", "Hype"],
  cinematic: ["Natural", "Cinematic"],
  caption_loudness: ["Quiet captions", "Loud captions"],
  graphics: ["Footage only", "Lots of graphics"],
  music: ["Voice only", "Music under"],
  warmth: ["Cool", "Warm"],
  minimalism: ["Busy", "Minimal"],
};

async function call<T>(url: string, init?: RequestInit): Promise<{ ok: boolean; body: T & { error?: string } }> {
  const r = await fetch(url, { ...init, headers: init?.body ? { "Content-Type": "application/json" } : undefined });
  return { ok: r.ok, body: (await r.json().catch(() => ({}))) as T & { error?: string } };
}

/**
 * The style test as a blind A/B: two samples side by side (sides shuffled per customer by Genesis), and five answers:
 * this one, that one, both, neither, skip. Each click is saved at once, so leaving half-way loses nothing.
 * Then the customer sees what their answers mean as sliders they can move, and can rename, switch off, reset, delete,
 * download, keep several profiles, or make a temporary try-out profile.
 */
export function GenesisDnaOnboarding() {
  const [pairs, setPairs] = useState<Pair[]>([]);
  const [profiles, setProfiles] = useState<Summary[]>([]);
  const [current, setCurrent] = useState<Profile | null>(null);
  const [step, setStep] = useState(0);
  const [retake, setRetake] = useState(false);
  const [name, setName] = useState("My style");
  const [temporary, setTemporary] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [p, l] = await Promise.all([call<{ pairs: Pair[] }>("/api/genesis/dna?pairs=1"), call<{ profiles: Summary[] }>("/api/genesis/dna")]);
    if (!p.ok || !l.ok) return setMessage(p.body.error ?? l.body.error ?? "Could not load the style test.");
    setPairs(p.body.pairs);
    setProfiles(l.body.profiles);
  }, []);
  useEffect(() => {
    let live = true;
    Promise.all([call<{ pairs: Pair[] }>("/api/genesis/dna?pairs=1"), call<{ profiles: Summary[] }>("/api/genesis/dna")])
      .then(([p, l]) => {
        if (!live) return;
        if (!p.ok || !l.ok) return setMessage(p.body.error ?? l.body.error ?? "Could not load the style test.");
        setPairs(p.body.pairs);
        setProfiles(l.body.profiles);
      })
      .catch(() => live && setMessage("Could not reach Era. Check your connection."));
    return () => {
      live = false;
    };
  }, []);

  async function open(id: string) {
    const r = await call<Profile>(`/api/genesis/dna/${encodeURIComponent(id)}`);
    if (!r.ok) return setMessage(r.body.error ?? "Could not open that profile.");
    setCurrent(r.body);
    setRetake(false);
    setStep(pairs.findIndex((q) => !(q.id in r.body.answers)));
  }

  async function create() {
    setBusy(true);
    const r = await call<Profile>("/api/genesis/dna", { method: "POST", body: JSON.stringify({ name, temporary }) });
    setBusy(false);
    if (!r.ok) return setMessage(r.body.error ?? "Could not make the profile.");
    setCurrent(r.body);
    setStep(0);
    setMessage(temporary ? "Temporary profile: it never learns from your edits and is gone after a day." : null);
    void load();
  }

  async function act(body: Record<string, unknown>) {
    if (!current) return null;
    setBusy(true);
    const r = await call<Profile>(`/api/genesis/dna/${encodeURIComponent(current.profile_id)}`, { method: "POST", body: JSON.stringify(body) });
    setBusy(false);
    if (!r.ok) {
      setMessage(r.body.error ?? "That did not save. Try again.");
      return null;
    }
    setCurrent(r.body);
    return r.body;
  }

  async function answer(pair: Pair, choice: string) {
    const saved = await act({ action: "answer", question: pair.id, choice, shownLeft: pair.left.choice });
    if (saved) setStep((s) => s + 1);
  }

  async function remove() {
    if (!current) return;
    const r = await call(`/api/genesis/dna/${encodeURIComponent(current.profile_id)}`, { method: "DELETE" });
    if (!r.ok) return setMessage(r.body.error ?? "Could not delete it.");
    setCurrent(null);
    setMessage("Deleted.");
    void load();
  }

  function download() {
    if (!current) return;
    const blob = new Blob([JSON.stringify(current, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${current.name.replace(/[^\w-]+/g, "_") || "style"}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const testing = current && (retake || step >= 0) && step < pairs.length && (retake || Object.keys(current.answers).length < pairs.length);
  const pair = testing ? pairs[step] : null;

  return (
    <div className="mt-6 grid max-w-5xl gap-10 md:grid-cols-[16rem_1fr]">
      <aside aria-label="Your style profiles" className="order-2 flex flex-col gap-3 md:order-1">
        <h2 className="t-label text-muted">Your style profiles</h2>
        <ul className="flex flex-col gap-1" data-testid="dna-profiles">
          {profiles.map((p) => (
            <li key={p.profile_id}>
              <button
                type="button"
                onClick={() => void open(p.profile_id)}
                className={`w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-surface ${current?.profile_id === p.profile_id ? "bg-surface" : ""}`}
              >
                {p.name}
                {p.temporary ? <span className="ml-2 text-xs text-muted">temporary</span> : null}
                {p.enabled === false ? <span className="ml-2 text-xs text-muted">off</span> : null}
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex flex-col gap-2 rounded-xl border border-[var(--line)] p-3">
          <label htmlFor="dna-name" className="text-sm text-muted">
            New profile
          </label>
          <input
            id="dna-name"
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
            className="rounded-lg border border-[var(--line)] bg-transparent px-3 py-2 text-sm"
          />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={temporary} onChange={(e) => setTemporary(e.target.checked)} /> Temporary (a try-out, gone after a day)
          </label>
          <Button size="md" variant="outline" onClick={() => void create()} disabled={busy}>
            Start the style test
          </Button>
        </div>
      </aside>

      <section aria-live="polite" className="order-1 md:order-2">
        {!current ? (
          <div>
            <h1 className="t-h2">Find your style</h1>
            <p className="mt-2 max-w-prose text-muted">
              Eight quick choices between two versions of the same moment. There are no right answers: pick the one that feels like you,
              both, neither, or skip. Your edits start from what you choose, and you can change it any time.
            </p>
          </div>
        ) : pair ? (
          <div data-testid="dna-pair">
            <p className="font-mono text-xs text-muted">
              {step + 1} / {pairs.length}
            </p>
            <h2 className="t-h3 mt-1">{pair.prompt}</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {([pair.left, pair.right] as const).map((side, i) => (
                <figure key={side.choice} className="rounded-2xl border border-[var(--line)] p-3">
                  {side.sample ? (
                    <video
                      src={`/api/genesis/dna/samples/${side.sample.split("/").pop()}`}
                      muted
                      loop
                      autoPlay
                      playsInline
                      className="aspect-[9/16] w-full rounded-xl bg-black object-cover"
                    />
                  ) : null}
                  <figcaption className="mt-2 text-sm">
                    <span className="font-mono text-xs text-muted">{i === 0 ? "Left" : "Right"}</span> {side.label}
                  </figcaption>
                </figure>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Your answer">
              <Button size="md" onClick={() => void answer(pair, pair.left.choice)} disabled={busy}>
                Left
              </Button>
              <Button size="md" onClick={() => void answer(pair, pair.right.choice)} disabled={busy}>
                Right
              </Button>
              <Button size="md" variant="outline" onClick={() => void answer(pair, "both")} disabled={busy}>
                Both
              </Button>
              <Button size="md" variant="outline" onClick={() => void answer(pair, "neither")} disabled={busy}>
                Neither
              </Button>
              <Button size="md" variant="ghost" onClick={() => void answer(pair, "skip")} disabled={busy}>
                Skip
              </Button>
            </div>
          </div>
        ) : (
          <div data-testid="dna-result">
            <h2 className="t-h3">{current.name}</h2>
            <p className="mt-1 text-sm text-muted">
              {current.signals} choices so far{current.temporary ? " · temporary, never learns" : ""}
              {current.enabled ? "" : " · switched off: edits use neutral taste"}
            </p>
            <div className="mt-5 flex flex-col gap-4">
              {Object.entries(AXIS_LABELS).map(([axis, [lo, hi]]) => (
                <label key={axis} className="grid grid-cols-[7rem_1fr_7rem] items-center gap-3 text-sm">
                  <span className="text-right text-muted">{lo}</span>
                  <input
                    type="range"
                    min={-100}
                    max={100}
                    value={Math.round((current.axes[axis] ?? 0) * 100)}
                    aria-label={`${lo} to ${hi}`}
                    onChange={(e) => setCurrent({ ...current, axes: { ...current.axes, [axis]: Number(e.target.value) / 100 } })}
                    onPointerUp={(e) => void act({ action: "patch", axes: { [axis]: Number((e.target as HTMLInputElement).value) / 100 } })}
                    onKeyUp={(e) => void act({ action: "patch", axes: { [axis]: Number((e.target as HTMLInputElement).value) / 100 } })}
                  />
                  <span className="text-muted">{hi}</span>
                </label>
              ))}
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              <Button size="md" variant="outline" onClick={() => void act({ action: "patch", enabled: !current.enabled })} disabled={busy}>
                {current.enabled ? "Switch off" : "Switch on"}
              </Button>
              <Button
                size="md"
                variant="outline"
                onClick={() => {
                  setRetake(true);
                  setStep(0);
                }}
                disabled={busy}
              >
                Retake the test
              </Button>
              <Button size="md" variant="outline" onClick={() => void act({ action: "reset" })} disabled={busy}>
                Reset to neutral
              </Button>
              <Button size="md" variant="ghost" onClick={download}>
                Download (JSON)
              </Button>
              <Button size="md" variant="ghost" onClick={() => void remove()} disabled={busy}>
                Delete
              </Button>
            </div>
          </div>
        )}
        {message ? (
          <p role="status" className="mt-4 text-sm text-ink-2">
            {message}
          </p>
        ) : null}
      </section>
    </div>
  );
}
