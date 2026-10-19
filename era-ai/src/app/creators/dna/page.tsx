import type { Metadata } from "next";
import { Suspense } from "react";
import { DnaStudio } from "@/components/creators/DnaStudio";

export const metadata: Metadata = {
  title: "Era DNA — your reusable editing profile",
  description: "Build an Era DNA profile from the edits you love: pacing, transitions, typography, zooms, caption and graphic colours, retention and what to avoid. Save it, name it, reuse it.",
  alternates: { canonical: "/creators/dna" },
};

export default function DnaPage() {
  return (
    <Suspense fallback={<div className="creators min-h-[calc(100svh-68px)]" />}>
      <DnaStudio />
    </Suspense>
  );
}
