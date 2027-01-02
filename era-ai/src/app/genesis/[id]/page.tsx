import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Plus } from "lucide-react";
import { GenesisProjectPanel } from "@/components/genesis/GenesisProjectPanel";
import { BackLink } from "@/components/genesis/studio/BackLink";
import { EditRoom } from "@/components/genesis/studio/EditRoom";
import { Room } from "@/components/genesis/studio/Room";
import { editorAccount, newEditor, pageTongue } from "@/lib/genesis/pages";

export const metadata: Metadata = { title: "Edit versions", robots: { index: false } };

/** A Genesis edit: its versions, cancel, go back, delete and restore. Hidden unless Genesis is on (admins: shadow). */
export default async function GenesisProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) notFound();
  const { account } = await editorAccount(`/genesis/${id}`);
  if (await newEditor(account))
    return (
      <Room first={await pageTongue()} className="container-era pb-24 pt-10">
        <BackLink />
        <EditRoom id={id} />
      </Room>
    );
  return (
    <div className="container-era pb-24 pt-10 md:pt-14">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/projects" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
          <ArrowLeft className="size-4" aria-hidden /> My projects
        </Link>
        <Link href="/genesis/new" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
          <Plus className="size-4" aria-hidden /> Start a new edit
        </Link>
      </div>
      <GenesisProjectPanel projectId={id} />
    </div>
  );
}
