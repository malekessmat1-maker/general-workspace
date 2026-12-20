import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { GenesisStartForm } from "@/components/genesis/GenesisStartForm";
import { getAccount } from "@/lib/account";
import { genesisFor } from "@/lib/genesis/manage";

export const metadata: Metadata = { title: "Start a new edit", robots: { index: false } };

/** Start a Genesis edit from Era. Hidden unless Genesis is on (admins: shadow), like /genesis/[id]. */
export default async function GenesisNewPage() {
  const account = await getAccount();
  if (!account) redirect("/login?next=/genesis/new");
  if (!genesisFor(account)) notFound();
  return (
    <div className="container-era pb-24 pt-10 md:pt-14">
      <Link href="/projects" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> My projects
      </Link>
      <GenesisStartForm />
    </div>
  );
}
