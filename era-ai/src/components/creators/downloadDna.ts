"use client";

import { dnaPdfName, type Dna } from "@/lib/dna";

/** Builds the Era DNA PDF in the browser and saves it to the creator's computer. */
export async function downloadDnaPdf(dna: Dna, thumbs?: (Uint8Array | null | undefined)[]): Promise<void> {
  const { buildDnaPdf } = await import("@/lib/dna-pdf");
  const bytes = await buildDnaPdf({ dna, thumbs });
  const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = dnaPdfName(dna);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
