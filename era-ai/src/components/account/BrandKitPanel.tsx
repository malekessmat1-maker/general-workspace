"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, Link2, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ColorField } from "@/components/ui/ColorField";
import { ARABIC_FONTS, BRAND_FONTS, DEFAULT_BRAND_KIT, LOGO_TYPES, MAX_LOGO_BYTES, type BrandKit } from "@/lib/epoch/editing";
import { humanError } from "@/lib/ui/human-error";

const COLOURS: [keyof BrandKit, string][] = [
  ["primary", "Primary"],
  ["secondary", "Secondary"],
  ["accent", "Accent"],
  ["text", "Text on dark"],
  ["textOnLight", "Text on light"],
];

/**
 * Settings → Brand kit (Era's engine, feature `editing`; the tab only exists then). Colours, fonts, corner roundness
 * and a logo, saved to the account; Era's engine uses them for captions and graphics in every edit it plans.
 */
export function BrandKitPanel() {
  const [kit, setKit] = useState<BrandKit | null>(null);
  const [saved, setSaved] = useState<BrandKit | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [busy, setBusy] = useState<"save" | "logo" | "remove" | "link" | null>(null);
  const [link, setLink] = useState("");
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const localPreview = useRef<string | null>(null);

  useEffect(() => {
    fetch("/api/epoch/brand", { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const d = (await r.json()) as { kit: BrandKit | null; logoUrl: string | null };
        setKit(d.kit ?? DEFAULT_BRAND_KIT);
        setSaved(d.kit);
        setLogoUrl(d.logoUrl);
        setState("ready");
      })
      .catch(() => setState("error"));
    return () => {
      if (localPreview.current) URL.revokeObjectURL(localPreview.current);
    };
  }, []);

  async function save(next: BrandKit | null, kind: "save" | "remove" = "save") {
    setBusy(kind);
    setMessage(null);
    try {
      const res = await fetch("/api/epoch/brand", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kit: next }) });
      const d = (await res.json().catch(() => ({}))) as { kit?: BrandKit | null; error?: string };
      if (!res.ok) throw new Error(d.error ?? "Your brand kit couldn’t be saved.");
      setSaved(d.kit ?? null);
      if (!next) {
        setKit(DEFAULT_BRAND_KIT);
        setLogoUrl(null);
      }
      setMessage({ text: next ? "Saved. Your next edits use this brand kit." : "Brand kit removed." });
    } catch (e) {
      setMessage({ text: humanError(e), error: true });
    } finally {
      setBusy(null);
    }
  }

  /** Fills the kit from the creator's website, YouTube channel or TikTok; they review it and save. */
  async function fromLink() {
    if (!link.trim()) return;
    setBusy("link");
    setMessage(null);
    try {
      const res = await fetch("/api/epoch/brand/from-link", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: link.trim() }) });
      const d = (await res.json().catch(() => ({}))) as { kit?: BrandKit; logoUrl?: string | null; name?: string | null; found?: { colors: string[]; fonts: string[]; logo: boolean }; error?: string };
      if (!res.ok || !d.kit) throw new Error(d.error ?? "That link couldn’t be read.");
      setKit({ ...d.kit, logoKey: d.kit.logoKey ?? kit?.logoKey ?? null });
      if (d.logoUrl) setLogoUrl(d.logoUrl);
      const what = [d.found?.logo ? "logo" : null, d.found?.colors.length ? "colours" : null, d.found?.fonts.length ? "fonts" : null].filter(Boolean);
      setMessage({ text: what.length ? `Found your ${what.join(", ")}${d.name ? ` for ${d.name}` : ""}. Check it below and save.` : "Nothing brand-specific was found on that page. Set it by hand below." });
    } catch (e) {
      setMessage({ text: humanError(e), error: true });
    } finally {
      setBusy(null);
    }
  }

  async function uploadLogo(file: File) {
    if (!kit) return;
    if (!LOGO_TYPES[file.type]) return setMessage({ text: "Upload a PNG, JPEG or WebP image.", error: true });
    if (file.size > MAX_LOGO_BYTES) return setMessage({ text: "That image is too large (2 MB at most).", error: true });
    setBusy("logo");
    setMessage(null);
    try {
      const res = await fetch("/api/epoch/brand/logo", { method: "POST", headers: { "Content-Type": file.type }, body: file });
      const d = (await res.json().catch(() => ({}))) as { logoKey?: string; error?: string };
      if (!res.ok || !d.logoKey) throw new Error(d.error ?? "The logo couldn’t be uploaded.");
      if (localPreview.current) URL.revokeObjectURL(localPreview.current);
      localPreview.current = URL.createObjectURL(file);
      setLogoUrl(localPreview.current);
      const next = { ...kit, logoKey: d.logoKey };
      setKit(next);
      setBusy(null);
      await save(next); // the logo is part of the kit: keep it saved together
    } catch (e) {
      setMessage({ text: humanError(e), error: true });
      setBusy(null);
    }
  }

  if (state === "loading") {
    return (
      <p role="status" className="flex items-center gap-2 text-sm text-muted">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Loading your brand kit…
      </p>
    );
  }
  if (state === "error" || !kit) return <p className="text-sm text-muted">Your brand kit can’t be read right now. Please try again later.</p>;

  const set = <K extends keyof BrandKit>(k: K, v: BrandKit[K]) => setKit({ ...kit, [k]: v });
  const changed = JSON.stringify(kit) !== JSON.stringify(saved);

  return (
    <div className="grid gap-8">
      <form
        className="grid gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void fromLink();
        }}
      >
        <label htmlFor="brand-link" className="t-label text-muted">
          Fill it from a link
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            <Link2 className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <input
              id="brand-link"
              type="text"
              autoComplete="url"
              inputMode="url"
              value={link}
              onChange={(e) => setLink(e.target.value.slice(0, 500))}
              placeholder="Your website, YouTube channel or TikTok"
              className="h-11 w-full rounded-[var(--radius-md)] border border-line bg-surface ps-9 pe-3 text-sm text-ink placeholder:text-muted"
            />
          </div>
          <Button type="submit" variant="outline" disabled={busy !== null || !link.trim()}>
            {busy === "link" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            {busy === "link" ? "Reading…" : "Read my brand"}
          </Button>
        </div>
        <p className="text-xs text-muted">Era reads the page’s logo, colours and fonts. Nothing is saved until you press Save.</p>
      </form>

      <div className="frame flex flex-col gap-4 bg-raised p-5 sm:flex-row sm:items-center" aria-label="Preview">
        <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-[var(--radius-md)] border border-line" style={{ background: kit.secondary }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- the owner's own logo, served privately */}
          {logoUrl ? <img src={logoUrl} alt="Your logo" className="max-h-full max-w-full object-contain p-2" /> : <span className="text-xs" style={{ color: kit.text }}>Logo</span>}
        </div>
        <div className="min-w-0">
          <p className="text-2xl font-bold" style={{ fontFamily: kit.fontFamily, color: kit.primary }}>
            Your headline
          </p>
          <p className="mt-1 text-sm" style={{ fontFamily: kit.bodyFont }}>
            Captions and graphics in your colours.{" "}
            <span className="px-1.5 py-0.5" style={{ background: kit.accent, color: kit.textOnLight, borderRadius: `${Math.round(kit.roundness * 12)}px` }}>
              key word
            </span>
          </p>
        </div>
      </div>

      <fieldset>
        <legend className="t-label text-muted">Colours</legend>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          {COLOURS.map(([k, label]) => (
            <ColorField key={k} label={label} value={kit[k] as string} onChange={(hex) => set(k, hex as never)} />
          ))}
        </div>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="t-label mb-3 text-muted">Fonts</legend>
        <FontSelect label="Headings" value={kit.fontFamily} options={BRAND_FONTS} onChange={(v) => set("fontFamily", v as BrandKit["fontFamily"])} />
        <FontSelect label="Body" value={kit.bodyFont} options={BRAND_FONTS} onChange={(v) => set("bodyFont", v as BrandKit["bodyFont"])} />
        <FontSelect label="Arabic" value={kit.arabicFont} options={ARABIC_FONTS} onChange={(v) => set("arabicFont", v as BrandKit["arabicFont"])} />
      </fieldset>

      <label className="block max-w-sm">
        <span className="t-label text-muted">Corners</span>
        <input type="range" min={0} max={1} step={0.25} value={kit.roundness} onChange={(e) => set("roundness", Number(e.target.value))} className="mt-2 w-full accent-[var(--accent)]" />
        <span className="field-hint">{kit.roundness === 0 ? "Sharp" : kit.roundness === 1 ? "Pills" : "Rounded"}</span>
      </label>

      <div>
        <span className="t-label text-muted">Logo</span>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept={Object.keys(LOGO_TYPES).join(",")}
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void uploadLogo(f);
              e.target.value = "";
            }}
          />
          <Button type="button" variant="outline" onClick={() => fileRef.current?.click()} disabled={busy !== null} aria-busy={busy === "logo"}>
            {busy === "logo" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ImagePlus className="size-4" aria-hidden />}
            {kit.logoKey ? "Replace logo" : "Upload logo"}
          </Button>
          {kit.logoKey && (
            <Button
              type="button"
              variant="ghost"
              disabled={busy !== null}
              onClick={() => {
                setKit({ ...kit, logoKey: null });
                setLogoUrl(null);
              }}
            >
              Remove logo
            </Button>
          )}
        </div>
        <p className="field-hint mt-1">PNG, JPEG or WebP, up to 2 MB. A transparent PNG looks best.</p>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
        <Button type="button" variant="ink" onClick={() => void save(kit)} disabled={busy !== null || !changed} aria-busy={busy === "save"}>
          {busy === "save" && <Loader2 className="size-4 animate-spin" aria-hidden />}
          Save brand kit
        </Button>
        {saved && (
          <Button type="button" variant="ghost" onClick={() => void save(null, "remove")} disabled={busy !== null} aria-busy={busy === "remove"}>
            <Trash2 className="size-4" aria-hidden /> Remove brand kit
          </Button>
        )}
        {message && (
          <p role={message.error ? "alert" : "status"} className={message.error ? "text-sm text-danger" : "text-sm text-ink-2"}>
            {message.text}
          </p>
        )}
      </div>
    </div>
  );
}

function FontSelect({ label, value, options, onChange }: { label: string; value: string; options: readonly string[]; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="field-hint block">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="mt-1 h-11 w-full rounded-[var(--radius-sm)] border border-line bg-raised px-3 text-sm">
        {options.map((f) => (
          <option key={f} value={f}>
            {f}
          </option>
        ))}
      </select>
    </label>
  );
}
