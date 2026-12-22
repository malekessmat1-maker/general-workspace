import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { GenesisDnaOnboarding } from "@/components/genesis/GenesisDnaOnboarding";
import { editorAccount, newEditor } from "@/lib/genesis/pages";

export const metadata: Metadata = { title: "Your style", robots: { index: false } };

/** The Genesis style test (blind A/B) and style profiles. Hidden unless Genesis is on (admins: shadow). */
export default async function GenesisDnaPage() {
  const { account } = await editorAccount("/genesis/dna");
  if (await newEditor(account.id, account.isAdmin)) redirect("/genesis/style");
  return (
    <div className="container-era pb-24 pt-10 md:pt-14">
      <Link href="/projects" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> My projects
      </Link>
      <GenesisDnaOnboarding />
    </div>
  );
}
