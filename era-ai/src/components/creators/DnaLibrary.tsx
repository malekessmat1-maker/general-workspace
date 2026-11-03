"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Cloud, Download, HardDrive, Loader2, MessageSquare, Pencil, Plus, Trash2, Wand2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { downloadDnaPdf } from "./downloadDna";
import type { useDnaLibrary } from "./useDnaLibrary";

/** The creator's saved DNA profiles: make one active, edit it, download its PDF, or delete it. */
export function DnaLibrary({ library, onEdit }: { library: ReturnType<typeof useDnaLibrary>; onEdit: (id: string) => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);

  if (!library.ready) {
    return (
      <div className="grid gap-3" aria-busy>
        {[0, 1].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-white/[0.04]" />)}
      </div>
    );
  }

  if (!library.entries.length) {
    return (
      <div className="flex h-full min-h-64 flex-col items-center justify-center rounded-[22px] border border-white/10 bg-white/[0.02] px-6 py-12 text-center">
        <p className="font-display text-xl font-semibold">No DNA yet</p>
        <p className="mt-2 max-w-sm text-sm text-white/55">Build your first profile in a few minutes, or drop a DNA PDF you saved before.</p>
        <Link href="/creators/dna" className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-medium text-black">
          <Plus className="size-4" aria-hidden /> Build your DNA
        </Link>
        {!library.signedIn && <p className="mt-4 text-xs text-white/40"><Link href="/login?next=/creators" className="underline underline-offset-4">Log in</Link> to keep profiles on your account across devices.</p>}
      </div>
    );
  }

  return (
    <div>
      <ul className="grid gap-3">
        {library.entries.map(({ dna, savedAt, where }) => {
          const active = library.activeId === dna.id;
          return (
            <li key={dna.id} className={cn("rounded-[20px] border p-4 transition-colors sm:p-5", active ? "border-[#FF5A1F] bg-[#FF5A1F]/[0.08]" : "border-white/10 bg-white/[0.02]")}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 truncate font-medium">
                    {dna.name}
                    {active && <span className="rounded-full bg-[#FF5A1F] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-[#12110F]">Active</span>}
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-white/45">
                    {where === "account" ? <Cloud className="size-3.5" aria-hidden /> : <HardDrive className="size-3.5" aria-hidden />}
                    {where === "account" ? "On your account" : "On this device"} · saved {new Date(savedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })} · {dna.references.length} refs
                  </p>
                </div>
                <div className="flex gap-1.5" aria-label="Colours" role="img">
                  {dna.graphics.palettes[dna.graphics.types[0]].map((c, i) => <span key={i} className="size-5 rounded-md ring-1 ring-white/15" style={{ background: c }} />)}
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => library.setActive(active ? null : dna.id)} aria-pressed={active} className={cn("inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium", active ? "bg-white text-black" : "border border-white/20 text-white/85 hover:border-white/50")}>
                  {active && <Check className="size-4" aria-hidden />} {active ? "In use" : "Use this DNA"}
                </button>
                <Link href={`/chat?dna=${encodeURIComponent(dna.id)}`} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-sm font-medium text-black">
                  <MessageSquare className="size-3.5" aria-hidden /> Chat with it
                </Link>
                <Link href={`/create?dna=${encodeURIComponent(dna.id)}`} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#FF5A1F] px-3.5 text-sm font-medium text-[#12110F]">
                  <Wand2 className="size-3.5" aria-hidden /> Create with it
                </Link>
                <button type="button" onClick={() => onEdit(dna.id)} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/20 px-3.5 text-sm text-white/85 hover:border-white/50">
                  <Pencil className="size-3.5" aria-hidden /> Edit
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setBusy(dna.id);
                    await downloadDnaPdf(dna).catch(() => undefined);
                    setBusy(null);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/20 px-3.5 text-sm text-white/85 hover:border-white/50"
                >
                  {busy === dna.id ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Download className="size-3.5" aria-hidden />} PDF
                </button>
                {confirm === dna.id ? (
                  <span className="ml-auto flex items-center gap-2 text-sm">
                    Delete for good?
                    <button type="button" onClick={() => { void library.remove(dna.id); setConfirm(null); }} className="rounded-full bg-danger px-3 py-1.5 text-xs font-medium text-white">Delete</button>
                    <button type="button" onClick={() => setConfirm(null)} className="text-xs text-white/60 underline underline-offset-4">Keep</button>
                  </span>
                ) : (
                  <button type="button" onClick={() => setConfirm(dna.id)} aria-label={`Delete ${dna.name}`} className="ml-auto inline-flex size-9 items-center justify-center rounded-full text-white/50 hover:bg-white/10 hover:text-danger">
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <Link href="/creators/dna" className="mt-4 inline-flex h-11 items-center gap-2 rounded-full border border-white/15 px-5 text-sm text-white/85 hover:border-white/40">
        <Plus className="size-4" aria-hidden /> New DNA
      </Link>
      {!library.signedIn && <p className="mt-3 text-xs text-white/40"><Link href="/login?next=/creators" className="underline underline-offset-4">Log in</Link> to keep profiles on your account across devices.</p>}
    </div>
  );
}
