"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { PremiumShotPanel, fetchPremiumAvailability, type PremiumAvailability } from "@/components/create/PremiumShotPanel";
import { includedWith } from "@/lib/plan-features";
import { ToolNote } from "./ToolHeader";

type Clip = { id: string; prompt: string; status: string; durationS: number; tierLabel: string; fileUrl: string | null; error: string | null; createdAt: string };

/**
 * AI Video on its own: describe a shot, pick quality and length, get a clip to download (or use it in Studio).
 * Only shows the maker when AI video is switched on for this customer; otherwise says plainly why not.
 */
export function AiVideoTool() {
  const [availability, setAvailability] = useState<PremiumAvailability | null | undefined>(undefined);
  const [clips, setClips] = useState<Clip[]>([]);
  const [panelKey, setPanelKey] = useState(0);

  const loadClips = useCallback(async () => {
    try {
      const res = await fetch("/api/premium/shots", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { shots?: Clip[] };
      setClips(data.shots ?? []);
    } catch {
      // offline for a moment
    }
  }, []);

  useEffect(() => {
    let live = true;
    void fetchPremiumAvailability().then((a) => {
      if (!live) return;
      setAvailability(a);
      if (a) void loadClips();
    });
    return () => {
      live = false;
    };
  }, [loadClips]);

  if (availability === undefined) {
    return (
      <p className="flex items-center justify-center gap-2 text-sm text-muted" role="status">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Loading…
      </p>
    );
  }
  if (availability === null) {
    return <ToolNote>AI Video isn’t switched on for your account yet. {includedWith("ai_shots")}</ToolNote>;
  }
  if (!availability.tiers.some((t) => t.allowed)) {
    return <ToolNote>{availability.tiers[0]?.upgrade ?? includedWith("ai_shots")}</ToolNote>;
  }

  return (
    <div className="space-y-8 text-start">
      <PremiumShotPanel
        key={panelKey}
        availability={availability}
        dark={false}
        onAdd={() => void loadClips()}
        onClose={() => {
          setPanelKey((k) => k + 1);
          void loadClips();
        }}
      />

      <section aria-labelledby="my-clips">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="my-clips" className="t-h3">Your clips</h2>
          <button type="button" onClick={() => void loadClips()} className="text-sm text-muted underline underline-offset-4 hover:text-ink">
            Refresh
          </button>
        </div>
        {clips.length === 0 ? (
          <p className="mt-3 text-sm text-muted">Clips you make appear here. They usually take a few minutes.</p>
        ) : (
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {clips.map((c) => (
              <li key={c.id} className="rounded-2xl border border-line bg-raised p-3">
                {c.status === "succeeded" && c.fileUrl ? (
                  <video src={c.fileUrl} controls playsInline preload="metadata" className="aspect-video w-full rounded-xl bg-black object-contain" />
                ) : (
                  <div className="flex aspect-video items-center justify-center rounded-xl bg-surface text-sm text-muted">
                    {c.status === "failed" ? (c.error ?? "This clip couldn’t be made. Your credits were returned.") : (
                      <span className="inline-flex items-center gap-2"><Loader2 className="size-4 animate-spin" aria-hidden /> Making it…</span>
                    )}
                  </div>
                )}
                <p className="mt-2 line-clamp-2 text-sm">{c.prompt}</p>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                  <span>{c.tierLabel} · {c.durationS}s</span>
                  {c.status === "succeeded" && c.fileUrl && (
                    <a href={`${c.fileUrl}?download=1`} className="inline-flex items-center gap-1 font-medium text-ink underline underline-offset-4">
                      <Download className="size-3.5" aria-hidden /> Download
                    </a>
                  )}
                </p>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-6 text-sm text-muted">
          Want these clips inside an edit with a voiceover? Describe it all in{" "}
          <Link href="/chat" className="font-medium text-ink underline underline-offset-4">Studio</Link> — Era makes the clips and puts them in for you.
        </p>
      </section>
    </div>
  );
}
