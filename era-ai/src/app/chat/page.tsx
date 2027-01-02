import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ChatApp } from "@/components/chat/ChatApp";
import { getAccount } from "@/lib/account";
import { chatEpochFeatures } from "@/lib/epoch/server";
import { chatHistory, chatWallet } from "@/lib/chat-data";
import { claudeHealth } from "@/lib/claude/server";
import { toNewEditor } from "@/lib/genesis/pages";

export const metadata: Metadata = { title: "Chat", robots: { index: false } };

export default async function ChatPage({ searchParams }: PageProps<"/chat">) {
  await toNewEditor(await searchParams);
  const account = await getAccount();
  if (!account) redirect("/login?next=/chat");
  const [history, wallet, epochFeatures] = await Promise.all([chatHistory(account.id), chatWallet(account.id), chatEpochFeatures(account)]);
  return <ChatApp initialThread={[]} history={history} enabled={claudeHealth().mode !== "off" && wallet !== null} wallet={wallet} epochFeatures={epochFeatures} />;
}
