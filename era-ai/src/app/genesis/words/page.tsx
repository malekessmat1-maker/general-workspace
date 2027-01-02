import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/genesis/studio/BackLink";
import { WordsRoom } from "@/components/genesis/studio/WordsRoom";
import { Room } from "@/components/genesis/studio/Room";
import { editorAccount, newEditor, pageTongue } from "@/lib/genesis/pages";

export const metadata: Metadata = { title: "Your names and words", robots: { index: false } };

export default async function WordsPage() {
  const { account } = await editorAccount("/genesis/words");
  if (!(await newEditor(account))) redirect("/genesis/new");
  return (
    <Room first={await pageTongue()} className="container-era pb-24 pt-10 md:pt-14">
      <BackLink />
      <WordsRoom />
    </Room>
  );
}
