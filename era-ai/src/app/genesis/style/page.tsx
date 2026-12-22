import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/genesis/studio/BackLink";
import { StyleHome } from "@/components/genesis/studio/StyleHome";
import { editorAccount, newEditor } from "@/lib/genesis/pages";

export const metadata: Metadata = { title: "Era DNA", robots: { index: false } };

export default async function StylePage() {
  const { account } = await editorAccount("/genesis/style");
  if (!(await newEditor(account.id, account.isAdmin))) redirect("/genesis/dna");
  return (
    <div className="container-era pb-24 pt-10 md:pt-14">
      <BackLink />
      <Suspense><StyleHome /></Suspense>
    </div>
  );
}
