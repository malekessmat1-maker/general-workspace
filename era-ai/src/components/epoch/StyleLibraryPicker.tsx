"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import { cn } from "@/lib/cn";
import Link from "next/link";
import { CINEMATIC_STYLES, MY_STYLE_ID, MY_STYLE_NAME, SOCIAL_STYLES, STYLE_FAMILIES, styleLabel, type StyleFamily } from "@/lib/epoch/editing";
import { LAUNCH_STYLES } from "@/lib/render/launch";
import { humanError } from "@/lib/ui/human-error";

/** Launch styles as picker rows: no footage needed, Era makes the whole film from the message. */
const LAUNCH_ROWS = LAUNCH_STYLES.map((s) => ({ id: `launch:${s.id}`, name: s.label, line: s.about, adds: [] as readonly string[] }));

type Row = { id: string; family: StyleFamily; name: string; font: string; palette: string[]; templates: string[]; popups: string[] };
type Page = { styles: Row[]; total: number; nextCursor: string | null };

/**
 * The style library (Era's engine, feature `editing`): the social edit styles and trending presets and the three cinematic levels (fixed,
 * shown with a frame of each), then five families of 1,000 styles each, searchable, one page at a time from /api/epoch/styles. Picking a style
 * closes the panel; "Clear" goes back to Era choosing from the message.
 */
export function StyleLibraryPicker({
  selectedId,
  onPick,
  onClose,
  className,
}: {
  selectedId: string | null;
  onPick: (style: { id: string; name: string } | null) => void;
  onClose: () => void;
  className?: string;
}) {
  const [family, setFamily] = useState<StyleFamily | "cinematic" | "social" | "launch">("social");
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const request = useRef(0);
  const searchRef = useRef<HTMLInputElement>(null);
  // The creator's learned style ("My style", Settings → My style): offered first when it's ready.
  const [mine, setMine] = useState<{ status: string; card: string[]; measured: number } | null | undefined>(undefined);
  useEffect(() => {
    fetch("/api/epoch/my-style", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<{ style: { status: string; card: string[]; measured: number } | null }>) : { style: null }))
      .then((d) => setMine(d.style))
      .catch(() => setMine(null));
  }, []);

  async function load(fam: StyleFamily, q: string, from: string | null) {
    const n = ++request.current;
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ family: fam, limit: "40" });
    if (q.trim()) params.set("q", q.trim());
    if (from) params.set("cursor", from);
    try {
      const res = await fetch(`/api/epoch/styles?${params}`);
      const data = (await res.json().catch(() => ({}))) as Partial<Page> & { error?: string };
      if (n !== request.current) return;
      if (!res.ok) throw new Error(data.error ?? "The styles couldn't be loaded.");
      setRows((list) => (from ? [...list, ...(data.styles ?? [])] : data.styles ?? []));
      setTotal(data.total ?? null);
      setCursor(data.nextCursor ?? null);
    } catch (e) {
      if (n === request.current) setError(humanError(e, "The styles couldn't be loaded."));
    } finally {
      if (n === request.current) setLoading(false);
    }
  }

  // A new family or search starts from the first page (search waits for a pause in typing).
  useEffect(() => {
    if (family === "cinematic" || family === "social" || family === "launch") return; // a fixed list, nothing to fetch
    const t = setTimeout(() => void load(family, query, null), query ? 250 : 0);
    return () => clearTimeout(t);
  }, [family, query]);
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (c: { name: string; line: string; adds: readonly string[] }) =>
    terms.every((t) => `${c.name} ${c.line} ${c.adds.join(" ")}`.toLowerCase().includes(t));
  const fixed = family === "social" ? SOCIAL_STYLES.filter(matches) : family === "launch" ? LAUNCH_ROWS.filter(matches) : CINEMATIC_STYLES.filter(matches);
  const isFixed = family === "cinematic" || family === "social" || family === "launch";

  useEffect(() => {
    searchRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-label="Style library"
      className={cn("z-50 flex max-h-[26rem] w-[22rem] max-w-[calc(100vw-2rem)] flex-col rounded-2xl border border-line-strong bg-raised p-2.5 shadow-2xl", className)}
    >
      <div className="mb-2 flex items-center justify-between px-1">
        <span className="font-mono text-[10px] uppercase text-muted">Style library{!isFixed && total !== null ? ` · ${total.toLocaleString("en-US")}` : ""}</span>
        <div className="flex items-center gap-2">
          {selectedId && (
            <button type="button" onClick={() => onPick(null)} className="text-[11px] text-muted underline">
              Clear
            </button>
          )}
          <button type="button" onClick={onClose} aria-label="Close the style library" className="flex size-6 items-center justify-center rounded-full text-muted hover:bg-surface">
            <X className="size-3.5" aria-hidden />
          </button>
        </div>
      </div>

      <div role="tablist" aria-label="Style families" className="mb-2 flex gap-1 overflow-x-auto pb-0.5">
        {[{ id: "social" as const, label: "Social" }, { id: "cinematic" as const, label: "Cinematic" }, { id: "launch" as const, label: "Launch" }, ...STYLE_FAMILIES].map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={family === f.id}
            onClick={() => setFamily(f.id)}
            className={cn(
              "shrink-0 rounded-full border px-2.5 py-1 text-[11px]",
              family === f.id ? "border-accent bg-accent/10 text-ink" : "border-line text-muted hover:border-line-strong",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      <label className="relative mb-2 block">
        <span className="sr-only">Search styles</span>
        <Search className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" aria-hidden />
        <input
          ref={searchRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value.slice(0, 100))}
          placeholder="Search by look, font, colour…"
          className="h-8 w-full rounded-full border border-line bg-surface ps-8 pe-3 text-xs text-ink placeholder:text-muted"
        />
      </label>

      {isFixed && (
        <div role="tabpanel" className="min-h-0 flex-1 overflow-y-auto">
          {family === "social" && !query && mine !== undefined && (
            mine?.status === "ready" ? (
              <button
                type="button"
                onClick={() => onPick({ id: MY_STYLE_ID, name: MY_STYLE_NAME })}
                aria-pressed={selectedId === MY_STYLE_ID}
                className={cn(
                  "mb-1.5 flex w-full items-center gap-2.5 rounded-lg border p-2 text-start text-xs",
                  selectedId === MY_STYLE_ID ? "border-accent bg-accent/10" : "border-line hover:border-line-strong",
                )}
              >
                <span aria-hidden className="flex h-[54px] w-10 shrink-0 items-center justify-center rounded bg-gradient-to-b from-accent/80 to-ink/80 text-[10px] font-semibold text-white">You</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-ink">{MY_STYLE_NAME}</span>
                  <span className="line-clamp-2 text-[10px] leading-snug text-muted">{mine.card.slice(0, 2).join(" · ") || `Learned from ${mine.measured} of your videos`}</span>
                </span>
              </button>
            ) : (
              <Link href="/settings?tab=style" className="mb-1.5 block rounded-lg border border-dashed border-line p-2 text-[11px] text-muted hover:border-line-strong">
                {mine && (mine.status === "queued" || mine.status === "measuring") ? "Era is learning your style…" : "Teach Era your own style from your videos →"}
              </Link>
            )
          )}
          {fixed.length === 0 && <p className="px-1 py-2 text-xs text-muted">No styles match that. Try another word.</p>}
          <ul className="grid gap-1.5">
            {fixed.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => onPick({ id: c.id, name: c.name })}
                  aria-pressed={selectedId === c.id}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-lg border p-1.5 text-start text-xs",
                    selectedId === c.id ? "border-accent bg-accent/10" : "border-line hover:border-line-strong",
                  )}
                >
                  {family === "launch" ? (
                    <span aria-hidden className="flex h-[54px] w-24 shrink-0 items-center justify-center rounded bg-gradient-to-br from-accent/70 to-ink/80 font-mono text-[10px] uppercase tracking-wider text-white">
                      {c.name.split(" ")[0]}
                    </span>
                  ) : (
                  // eslint-disable-next-line @next/next/no-img-element -- a small fixed thumbnail
                  <img
                    src={"image" in c ? c.image : `/work/social/${c.id}.jpg`}
                    alt=""
                    width={family === "social" ? 40 : 96}
                    height={family === "social" ? 71 : 54}
                    loading="lazy"
                    className={cn("shrink-0 rounded object-cover", family === "social" ? "h-[71px] w-10" : "h-[54px] w-24")}
                  />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink">{c.name}</span>
                    <span className="line-clamp-2 text-[10px] leading-snug text-muted">{c.line}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className="px-1 pt-2 text-[10px] leading-snug text-muted">
            {family === "social"
              ? "Or write “make it viral”, “a retention edit”, “podcast clip” or “a mini-doc” in your message."
              : family === "launch"
                ? "No footage needed: describe the product (name, what it does, features, address) and Era makes the whole film."
                : "Or write “a cinematic complex edit” in your message."}
          </p>
        </div>
      )}

      <div role="tabpanel" hidden={isFixed} className="min-h-0 flex-1 overflow-y-auto" aria-busy={loading}>
        {error && <p role="alert" className="px-1 py-2 text-xs text-danger">{error}</p>}
        {!error && !loading && rows.length === 0 && <p className="px-1 py-2 text-xs text-muted">No styles match that. Try another word.</p>}
        <ul className="grid gap-1">
          {rows.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => onPick({ id: s.id, name: styleLabel(s) })}
                aria-pressed={selectedId === s.id}
                className={cn(
                  "flex w-full items-center gap-2 rounded-lg border p-1.5 text-start text-xs",
                  selectedId === s.id ? "border-accent bg-accent/10" : "border-line hover:border-line-strong",
                )}
              >
                <span className="flex shrink-0 overflow-hidden rounded" aria-hidden>
                  {(s.palette.length ? s.palette : ["#888888"]).slice(0, 4).map((c, i) => (
                    <span key={`${c}-${i}`} className="block h-6 w-2.5" style={{ background: c }} />
                  ))}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-ink">{styleLabel(s)}</span>
                  <span className="block truncate text-[10px] text-muted">
                    {s.font}
                    {s.templates.length ? ` · ${s.templates.length} graphic${s.templates.length === 1 ? "" : "s"}` : ""}
                    {s.popups.length ? ` · ${s.popups.length} pop-up${s.popups.length === 1 ? "" : "s"}` : ""}
                  </span>
                </span>
                <span className="shrink-0 font-mono text-[9px] uppercase text-muted">{s.id}</span>
              </button>
            </li>
          ))}
        </ul>
        {loading && (
          <p role="status" className="flex items-center gap-1.5 px-1 py-2 text-xs text-muted">
            <Loader2 className="size-3.5 animate-spin" aria-hidden /> Loading styles…
          </p>
        )}
        {!loading && cursor && !isFixed && (
          <button type="button" onClick={() => !isFixed && void load(family, query, cursor)} className="mt-1.5 w-full rounded-full border border-line py-1.5 text-xs text-ink-2 hover:border-line-strong">
            Show more
          </button>
        )}
      </div>
    </div>
  );
}
