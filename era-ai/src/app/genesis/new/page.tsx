import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { GenesisStartForm } from "@/components/genesis/GenesisStartForm";
import { BackLink } from "@/components/genesis/studio/BackLink";
import { NewEdit } from "@/components/genesis/studio/NewEdit";
import { editorAccount, newEditor } from "@/lib/genesis/pages";

export const metadata: Metadata = { title: "Start a new edit", robots: { index: false } };

/** Start a Genesis edit from Era. Hidden unless Genesis is on (admins: shadow), like /genesis/[id]. */
export default async function GenesisNewPage() {
  const { account } = await editorAccount("/genesis/new");
  if (await newEditor(account.id, account.isAdmin))
    return (
      <div className="container-era pb-24 pt-10 md:pt-14">
        <BackLink />
        <NewEdit />
      </div>
    );
  return (
    <div className="container-era pb-24 pt-10 md:pt-14">
      <Link href="/projects" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> My projects
      </Link>
      <GenesisStartForm />
    </div>
  );
}
