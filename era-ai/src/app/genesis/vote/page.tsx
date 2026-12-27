import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink } from "@/components/genesis/studio/BackLink";
import { VoteRoom } from "@/components/genesis/studio/VoteRoom";
import { editorAccount } from "@/lib/genesis/pages";

export const metadata: Metadata = { title: "Which edit is better?", robots: { index: false } };

/** Private comparisons: only people the engine knows as reviewers find anything here. */
export default async function VotePage() {
  await editorAccount("/genesis/vote");
  return (
    <div className="container-era pb-24 pt-10 md:pt-14">
      <BackLink />
      <Suspense><VoteRoom /></Suspense>
    </div>
  );
}
