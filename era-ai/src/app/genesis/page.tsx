import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { GenesisHome } from "@/components/genesis/studio/Home";
import { editorAccount, newEditor } from "@/lib/genesis/pages";

export const metadata: Metadata = { title: "Era editor", robots: { index: false } };

/** The editor's home: ways to start, the customer's edits, their style, and what works right now. */
export default async function GenesisHomePage() {
  const { account } = await editorAccount("/genesis");
  if (!(await newEditor(account.id, account.isAdmin))) redirect("/genesis/new");
  return (
    <div className="container-era pb-24 pt-10 md:pt-14">
      <GenesisHome />
    </div>
  );
}
