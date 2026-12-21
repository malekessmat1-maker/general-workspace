import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { GenesisDnaOnboarding } from "@/components/genesis/GenesisDnaOnboarding";
import { getAccount } from "@/lib/account";
import { genesisFor } from "@/lib/genesis/manage";

export const metadata: Metadata = { title: "Your style", robots: { index: false } };

/** The Genesis style test (blind A/B) and style profiles. Hidden unless Genesis is on (admins: shadow). */
export default async function GenesisDnaPage() {
  const account = await getAccount();
  if (!account) redirect("/login?next=/genesis/dna");
  if (!genesisFor(account)) notFound();
  return (
    <div className="container-era pb-24 pt-10 md:pt-14">
      <Link href="/projects" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> My projects
      </Link>
      <GenesisDnaOnboarding />
    </div>
  );
}
