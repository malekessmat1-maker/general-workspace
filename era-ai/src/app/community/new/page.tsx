import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PublishForm } from "@/components/community/PublishForm";
import { getAccount } from "@/lib/account";

export const metadata: Metadata = { title: "Share a template — Community", robots: { index: false } };
export default async function CommunityNewPage() {
  const account = await getAccount();
  if (!account) redirect("/login?next=/community/new");
  return <PublishForm defaultCreatorName={account.name || account.email.split("@")[0]} />;
}
