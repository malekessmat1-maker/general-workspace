import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ChatApp } from "@/components/chat/ChatApp";
import { getAccount } from "@/lib/account";
import { chatHistory } from "@/lib/chat-data";
import { REVISION_CREDITS } from "@/lib/credits";
import { videoProviderEnabled } from "@/lib/video/config";

export const metadata: Metadata = { title: "Chat", robots: { index: false } };

export default async function ChatPage() {
  const account = await getAccount();
  if (!account) redirect("/login?next=/chat");
  return (
    <ChatApp
      initialRef={null}
      initialVersions={[]}
      initialTitle={null}
      history={await chatHistory(account.id)}
      revisable
      revisionCredits={REVISION_CREDITS}
      enabled={videoProviderEnabled()}
    />
  );
}
