"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { engine, type Summary } from "./engine";
import { together } from "./films";

const SOON = new Set<Summary["state"]>(["created", "analyzing", "planning", "rendering"] as Summary["state"][]);

/** "Make three films": the way from one of them to the others. Nothing for an edit that is alone. */
export function FilmsOfOne({ id, stamp, working }: { id: string; stamp: string; working: boolean }) {
  const [films, setFilms] = useState<ReturnType<typeof together>>([]);
  useEffect(() => {
    let live = true;
    const load = async () => {
      const r = await engine<Summary[]>("projects");
      if (live && r.ok) setFilms(together(r.data, id));
    };
    const first = setTimeout(() => void load(), 0);
    const t = working ? setInterval(() => void load(), 10_000) : null; // the next one appears while this page says that it is being made
    return () => { live = false; clearTimeout(first); if (t) clearInterval(t); };
  }, [id, stamp, working]);
  if (!films.length) return null;
  return (
    <nav aria-label="Films from this recording" className="mt-4 flex flex-wrap items-center gap-2 text-sm" data-testid="films">
      <span className="me-1 text-muted">Films from this recording</span>
      {films.map((f) => (
        <Link
          key={f.id} href={`/genesis/${f.id}`} aria-current={f.id === id ? "page" : undefined}
          className={cn("flex min-h-11 items-center rounded-full border px-4", f.id === id ? "border-accent text-accent-ink" : "border-line-strong hover:text-ink")}
        >
          Film {f.n}{f.id === id ? "" : f.state === "failed" ? ", not made" : SOON.has(f.state) ? ", being made" : ""}
        </Link>
      ))}
    </nav>
  );
}
