"use client";

import { useState } from "react";
import { Check, Link2, Loader2 } from "lucide-react";
import { MyStylePanel } from "@/components/account/MyStylePanel";
import { Button, ButtonLink } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { MY_STYLE_ID, type BrandKit } from "@/lib/epoch/editing";
import { humanError } from "@/lib/ui/human-error";

type Found = { kit: BrandKit; logoUrl: string | null; name: string | null; found: { colors: string[]; fonts: string[]; logo: boolean } };
const STEPS = ["Your brand", "Your style", "First edit"] as const;

/**
 * First run, three calm steps, each skippable: (1) paste a link and Era reads the brand (logo, colours, fonts) for a
 * kit the creator confirms; (2) optionally drop a few finished videos and Era learns how they edit (it keeps learning
 * in the background); (3) their first edit, opened with their style picked.
 */
export function Welcome({ name }: { name: string | null }) {
  const [step, setStep] = useState(0);
  const [link, setLink] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const [busy, setBusy] = useState<"read" | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [styleStarted, setStyleStarted] = useState(false);

  async function read() {
    if (!link.trim()) return;
    setBusy("read");
    setError(null);
    try {
      const res = await fetch("/api/epoch/brand/from-link", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: link.trim() }) });
      const d = (await res.json().catch(() => ({}))) as Partial<Found> & { error?: string };
      if (!res.ok || !d.kit) throw new Error(d.error ?? "That link couldn’t be read.");
      setFound(d as Found);
    } catch (e) {
      setError(humanError(e));
    } finally {
      setBusy(null);
    }
  }

  async function saveBrand() {
    if (!found) return;
    setBusy("save");
    setError(null);
    try {
      const res = await fetch("/api/epoch/brand", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kit: found.kit }) });
      if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Your brand couldn’t be saved.");
      setStep(1);
    } catch (e) {
      setError(humanError(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="grid gap-10">
      <header className="grid gap-3">
        <p className="t-label text-muted">Welcome{name ? `, ${name}` : ""}</p>
        <h1 className="t-h2 text-balance">Let’s make Era edit like you.</h1>
        <p className="max-w-lg text-ink-2">Two minutes, three steps. Skip any of them.</p>
        <ol className="mt-2 flex gap-2" aria-label="Steps">
          {STEPS.map((s, i) => (
            <li key={s} aria-current={i === step ? "step" : undefined} className={cn("flex items-center gap-2 rounded-full border px-3 py-1 text-xs", i === step ? "border-accent text-ink" : i < step ? "border-line text-ink-2" : "border-line text-muted")}>
              {i < step ? <Check className="size-3.5 text-accent" aria-hidden /> : <span className="font-mono">{i + 1}</span>}
              {s}
            </li>
          ))}
        </ol>
      </header>

      {step === 0 && (
        <section className="grid gap-6" aria-labelledby="brand-h">
          <div className="grid gap-2">
            <h2 id="brand-h" className="t-h3">Where can Era see your brand?</h2>
            <p className="text-sm text-ink-2">Paste your website, YouTube channel or TikTok. Era reads your logo, colours and fonts.</p>
          </div>
          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              void read();
            }}
          >
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Link to your website, YouTube channel or TikTok</span>
              <Link2 className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <input type="text" inputMode="url" autoComplete="url" autoFocus value={link} onChange={(e) => setLink(e.target.value.slice(0, 500))} placeholder="yourbrand.com or youtube.com/@you"
                     className="h-12 w-full rounded-[var(--radius-md)] border border-line bg-surface ps-9 pe-3 text-sm text-ink placeholder:text-muted" />
            </label>
            <Button type="submit" disabled={busy !== null || !link.trim()} aria-busy={busy === "read"}>
              {busy === "read" && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {busy === "read" ? "Reading…" : "Read my brand"}
            </Button>
          </form>

          {found && (
            <div className="frame grid gap-4 bg-raised p-5 sm:grid-cols-[auto_1fr] sm:items-center" aria-label="Your brand">
              <div className="flex size-20 items-center justify-center overflow-hidden rounded-[var(--radius-md)] border border-line" style={{ background: found.kit.secondary }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- the creator's own logo, served privately */}
                {found.logoUrl ? <img src={found.logoUrl} alt="Your logo" className="max-h-full max-w-full object-contain p-2" /> : <span className="text-xs" style={{ color: found.kit.text }}>No logo found</span>}
              </div>
              <div className="grid gap-2">
                <p className="text-xl font-bold" style={{ fontFamily: found.kit.fontFamily, color: found.kit.primary }}>{found.name ?? "Your headline"}</p>
                <div className="flex items-center gap-1.5" aria-label="Colours">
                  {[found.kit.primary, found.kit.secondary, found.kit.accent].map((c, i) => (
                    <span key={`${c}-${i}`} title={c} className="size-6 rounded-full border border-line" style={{ background: c }} />
                  ))}
                  <span className="ms-2 text-xs text-muted">{found.kit.fontFamily} · {found.kit.bodyFont}</span>
                </div>
                <p className="text-xs text-muted">You can change any of it later in Settings → Brand kit.</p>
              </div>
            </div>
          )}

          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <div className="flex flex-wrap gap-2">
            {found && (
              <Button type="button" onClick={() => void saveBrand()} disabled={busy !== null} aria-busy={busy === "save"}>
                {busy === "save" && <Loader2 className="size-4 animate-spin" aria-hidden />} Use this brand
              </Button>
            )}
            <Button type="button" variant="ghost" onClick={() => setStep(1)}>
              Skip
            </Button>
          </div>
        </section>
      )}

      {step === 1 && (
        <section className="grid gap-6" aria-labelledby="style-h">
          <div className="grid gap-2">
            <h2 id="style-h" className="t-h3">Show Era how you edit</h2>
            <p className="text-sm text-ink-2">Drop a few videos you’ve already posted. Era learns your pacing, captions, zooms, sound and colour, and keeps learning while you carry on.</p>
          </div>
          <MyStylePanel compact onStarted={() => setStyleStarted(true)} />
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => setStep(2)}>Continue</Button>
            <Button type="button" variant="ghost" onClick={() => setStep(2)}>Skip</Button>
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="grid gap-6" aria-labelledby="edit-h">
          <div className="grid gap-2">
            <h2 id="edit-h" className="t-h3">Your first edit</h2>
            <p className="text-sm text-ink-2">Drop one clip and say what you want. The preview plays as soon as the edit is planned; the full video follows a few seconds later.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ButtonLink href={styleStarted ? `/chat?style=${MY_STYLE_ID}` : "/chat"} arrow>
              Make my first edit
            </ButtonLink>
          </div>
        </section>
      )}
    </div>
  );
}
