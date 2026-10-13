"use client";

import { useEffect, useId, useRef, useState, type DragEvent } from "react";
import { Dna as DnaIcon, FileUp, Loader2, Upload } from "lucide-react";
import { cn } from "@/lib/cn";
import type { Dna } from "@/lib/dna";

const MAX_PDF = 25 * 1024 * 1024;

/**
 * The Era for Creators upload area. Drop (or paste, or browse for) a saved Era DNA PDF and the
 * profile inside it loads straight back. Footage dropped here gets a pointer to uploads for now.
 */
export function DnaDrop({ onLoaded, compact = false, className }: { onLoaded: (dna: Dna) => void; compact?: boolean; className?: string }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [state, setState] = useState<{ status: "idle" | "reading" } | { status: "error" | "info"; message: string }>({ status: "idle" });

  async function take(files: FileList | File[] | null) {
    const file = files && Array.from(files)[0];
    if (!file) return;
    if (file.type.startsWith("video/")) {
      return setState({ status: "info", message: "Footage uploads inside Era for Creators are coming soon — upload footage from Create for now. Drop your Era DNA PDF here to load your style." });
    }
    if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) return setState({ status: "error", message: "That isn’t a PDF. Drop the Era DNA PDF you downloaded when you saved your DNA." });
    if (file.size > MAX_PDF) return setState({ status: "error", message: "That PDF is too large to be an Era DNA file." });
    setState({ status: "reading" });
    try {
      const { readDnaPdf } = await import("@/lib/dna-pdf");
      const dna = await readDnaPdf(await file.arrayBuffer());
      if (!dna) return setState({ status: "error", message: "We couldn’t find an Era DNA profile inside that PDF. Use the file Era downloaded when you pressed Save DNA." });
      setState({ status: "idle" });
      onLoaded(dna);
    } catch {
      setState({ status: "error", message: "We couldn’t read that file. Try downloading your DNA again." });
    }
  }

  // Paste a copied PDF anywhere on the page.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      if (e.clipboardData?.files.length) {
        e.preventDefault();
        void take(e.clipboardData.files);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  });

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    void take(e.dataTransfer.files);
  };

  return (
    <div className={className}>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        className={cn(
          "relative flex flex-col items-center justify-center overflow-hidden rounded-[20px] border border-dashed text-center transition-colors",
          compact ? "px-5 py-6" : "px-6 py-12",
          over ? "border-[#60A5FA] bg-[#2563EB]/15" : "border-white/20 bg-white/[0.02] hover:border-white/35",
        )}
      >
        <span className={cn("flex items-center justify-center rounded-full bg-[#2563EB]/15 text-[#60A5FA]", compact ? "size-10" : "size-14")}>
          {state.status === "reading" ? <Loader2 className="size-5 animate-spin" aria-hidden /> : over ? <FileUp className="size-5" aria-hidden /> : <DnaIcon className="size-5" aria-hidden />}
        </span>
        <p className={cn("mt-4 font-medium", compact ? "text-sm" : "text-lg")}>{over ? "Drop to load your DNA" : "Drop your Era DNA PDF"}</p>
        <p className="mt-1 max-w-sm text-sm text-white/55">Or paste it here (⌘V / Ctrl+V). Your style loads exactly as you saved it.</p>
        <button type="button" onClick={() => input.current?.click()} className="mt-4 inline-flex h-10 items-center gap-2 rounded-full border border-white/20 px-4 text-sm text-white/85 hover:border-white/50">
          <Upload className="size-4" aria-hidden /> Choose file
        </button>
        <label htmlFor={id} className="sr-only">Upload an Era DNA PDF</label>
        <input id={id} ref={input} type="file" accept="application/pdf,.pdf,video/*" className="sr-only" onChange={(e) => { void take(e.target.files); e.target.value = ""; }} />
      </div>
      <div aria-live="polite">
        {(state.status === "error" || state.status === "info") && (
          <p role={state.status === "error" ? "alert" : undefined} className={cn("mt-3 text-sm", state.status === "error" ? "text-danger" : "text-white/65")}>{state.message}</p>
        )}
      </div>
    </div>
  );
}
