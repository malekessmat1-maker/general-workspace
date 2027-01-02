import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/genesis/studio/BackLink";
import { StyleTest } from "@/components/genesis/studio/StyleTest";
import { Room } from "@/components/genesis/studio/Room";
import { editorAccount, pageTongue } from "@/lib/genesis/pages";

export const metadata: Metadata = { title: "Your style", robots: { index: false } };

export default async function OneStylePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) notFound();
  await editorAccount(`/genesis/style/${id}`);
  return (
    <Room first={await pageTongue()} className="container-era pb-24 pt-10 md:pt-14">
      <BackLink href="/genesis/style">Era DNA</BackLink>
      <Suspense><StyleTest id={id} /></Suspense>
    </Room>
  );
}
