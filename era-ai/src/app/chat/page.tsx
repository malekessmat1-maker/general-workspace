import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ChatApp, type ChatCredits } from "@/components/chat/ChatApp";
import { getAccount } from "@/lib/account";
import { chatCredits } from "@/lib/billing/chat";
import { chatHistory } from "@/lib/chat-data";
import { REVISION_CREDITS } from "@/lib/credits";
import { videoProviderEnabled } from "@/lib/video/config";

export const metadata: Metadata = { title: "Chat", robots: { index: false } };

export default async function ChatPage() {
  const account = await getAccount();
  if (!account) redirect("/login?next=/chat");
  // The billing engine (plan credits) when it's live; otherwise the older studio-credit path.
  const billing = await chatCredits(account.id);
  const credits: ChatCredits = billing
    ? { engine: "billing", available: billing.available, unlimited: false, minimum: billing.minimum }
    : { engine: "studio", available: account.balance, unlimited: account.unlimited, minimum: null };
  return (
    <ChatApp
      initialRef={null}
      initialVersions={[]}
      initialTitle={null}
      history={await chatHistory(account.id)}
      revisable
      revisionCredits={REVISION_CREDITS}
      enabled={Boolean(billing) || videoProviderEnabled()}
      credits={credits}
    />
  );
}
