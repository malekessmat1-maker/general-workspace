import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/genesis/studio/BackLink";
import { StyleHome } from "@/components/genesis/studio/StyleHome";
import { Room } from "@/components/genesis/studio/Room";
import { editorAccount, newEditor, pageTongue } from "@/lib/genesis/pages";

export const metadata: Metadata = { title: "Era DNA", robots: { index: false } };

export default async function StylePage() {
  const { account } = await editorAccount("/genesis/style");
  if (!(await newEditor(account))) redirect("/genesis/dna");
  return (
    <Room first={await pageTongue()} className="container-era pb-24 pt-10 md:pt-14">
      <BackLink />
      <Suspense><StyleHome /></Suspense>
    </Room>
  );
}
