import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/genesis/studio/BackLink";
import { LibraryRoom } from "@/components/genesis/studio/LibraryRoom";
import { editorAccount, newEditor } from "@/lib/genesis/pages";

export const metadata: Metadata = { title: "Your photos and clips", robots: { index: false } };

export default async function LibraryPage() {
  const { account } = await editorAccount("/genesis/library");
  if (!(await newEditor(account.id, account.isAdmin))) redirect("/genesis/new");
  return (
    <div className="container-era pb-24 pt-10 md:pt-14">
      <BackLink />
      <LibraryRoom />
    </div>
  );
}
