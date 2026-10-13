import type { Metadata } from "next";
import { MessageSquare } from "lucide-react";
import { ChatApp } from "@/components/chat/ChatApp";
import { ButtonLink } from "@/components/ui/Button";
import { getAccount } from "@/lib/account";
import { chatHistory } from "@/lib/chat-data";
import { FREE_SIGNUP_CREDITS, REVISION_CREDITS } from "@/lib/credits";
import { videoProviderEnabled } from "@/lib/video/config";

export const metadata: Metadata = { title: "Chat", robots: { index: false } };

export default async function ChatPage() {
  const account = await getAccount();
  // Say what Chat is before asking anyone to sign in.
  if (!account) {
    return (
      <div className="container-era max-w-2xl py-16 md:py-24">
        <span className="flex size-12 items-center justify-center rounded-full bg-accent/15 text-accent-ink">
          <MessageSquare className="size-5" aria-hidden />
        </span>
        <h1 className="t-h2 mt-6">Make a video by chatting.</h1>
        <p className="t-lead mt-4">
          Describe the video you want from an idea, see the cost, and send it. The finished video appears in the conversation, and a follow-up
          message makes a new version ({REVISION_CREDITS} credits). For edits of your own footage, use Create.
        </p>
        <p className="mt-4 text-ink-2">Chat needs a free account — new accounts get {FREE_SIGNUP_CREDITS} credits.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href="/signup?next=/chat" arrow>Create a free account</ButtonLink>
          <ButtonLink href="/login?next=/chat" variant="outline">Log in</ButtonLink>
          <ButtonLink href="/create" variant="ghost">Use Create instead</ButtonLink>
        </div>
      </div>
    );
  }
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
