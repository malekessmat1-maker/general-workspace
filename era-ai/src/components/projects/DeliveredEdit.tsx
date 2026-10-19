"use client";

import { useState } from "react";
import { Download, Scissors } from "lucide-react";
import { TimelineEditor } from "@/components/projects/TimelineEditor";
import { cn } from "@/lib/cn";

/** Download name in Era's branding, e.g. era-ai_product-launch_v2.mp4 */
function resultFileName(title: string, version: number): string {
  const slug = title.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "video";
  return `era-ai_${slug}_v${version}.mp4`;
}

/** A finished edit delivered by the team: download it, or open it in the timeline to cut it further. */
export function DeliveredEdit({ url, projectRef, title, owner = false, email }: { url: string; projectRef: string; title: string; owner?: boolean; email?: string | null }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="mt-6 flex flex-wrap gap-3">
        <a href={url} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[0.9375rem] font-medium text-bg">
          <Download className="size-4" aria-hidden /> Download
        </a>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className={cn("inline-flex h-11 items-center gap-2 rounded-full border px-5 text-[0.9375rem] font-medium transition-colors", open ? "border-accent text-accent-ink" : "border-line-strong hover:border-ink")}
        >
          <Scissors className="size-4" aria-hidden /> {open ? "Close timeline" : "Edit in timeline"}
        </button>
      </div>
      {open && <TimelineEditor src={url} fileName={resultFileName(title, 1)} storageKey={`era.timeline.${projectRef}`} onClose={() => setOpen(false)} project={owner ? { ref: projectRef, source: "delivery", email } : undefined} />}
    </>
  );
}
