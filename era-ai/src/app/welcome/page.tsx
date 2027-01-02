import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Welcome } from "@/components/onboarding/Welcome";
import { getAccount } from "@/lib/account";
import { toNewEditor } from "@/lib/genesis/pages";
import { epochFeaturesFor } from "@/lib/epoch/server";

export const metadata: Metadata = { title: "Welcome", robots: { index: false } };

/** First run: the creator's brand from a link, their style from their own videos (optional), then their first edit. */
export default async function WelcomePage() {
  const account = await getAccount();
  if (!account) redirect("/login?next=/welcome");
  await toNewEditor();
  const features = await epochFeaturesFor(account);
  if (!features.includes("editing")) redirect("/chat"); // brand kits and learned styles need Era's editing engine
  return (
    <main className="mx-auto w-full max-w-2xl px-5 pb-24 pt-16 sm:pt-24">
      <Welcome name={account.name?.split(" ")[0] ?? null} />
    </main>
  );
}
