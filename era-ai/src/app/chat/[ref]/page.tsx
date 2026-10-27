import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ChatApp } from "@/components/chat/ChatApp";
import { getAccount } from "@/lib/account";
import { chatEpochFeatures } from "@/lib/epoch/server";
import { chatHistory, chatWallet } from "@/lib/chat-data";
import { publicJob } from "@/lib/claude/public";
import { claudeHealth, claudeRpc } from "@/lib/claude/server";
import { createSupabaseClaudeStore } from "@/lib/claude/supabase-store";

export const metadata: Metadata = { title: "Chat", robots: { index: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A chat: one export and its revisions. Chats from before VIVI moved to Claude live on in My projects. */
export default async function ChatThreadPage({ params }: PageProps<"/chat/[ref]">) {
  const { ref } = await params;
  if (/^ERA-[A-Z0-9]{6}$/.test(ref)) redirect(`/projects/${ref}`);
  if (!UUID.test(ref)) notFound();
  const account = await getAccount();
  if (!account) redirect(`/login?next=/chat/${encodeURIComponent(ref)}`);
  const thread = await createSupabaseClaudeStore(claudeRpc).getThread(ref, account.id).catch(() => null);
  if (!thread?.length) notFound();
  const [history, wallet, epochFeatures] = await Promise.all([chatHistory(account.id), chatWallet(account.id), chatEpochFeatures(account)]);
  return (
    <ChatApp
      key={ref}
      initialThread={thread.map(publicJob)}
      history={history}
      enabled={claudeHealth().mode !== "off" && wallet !== null}
      wallet={wallet}
      epochFeatures={epochFeatures}
    />
  );
}
