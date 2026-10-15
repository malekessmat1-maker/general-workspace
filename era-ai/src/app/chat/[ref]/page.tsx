import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ChatApp, type ChatCredits } from "@/components/chat/ChatApp";
import { getAccount } from "@/lib/account";
import { chatCredits, projectOperations } from "@/lib/billing/chat";
import { publicOperation } from "@/lib/billing/chat-public";
import { chatHistory } from "@/lib/chat-data";
import { REVISION_CREDITS } from "@/lib/credits";
import { supabaseServer } from "@/lib/supabase/server";
import { getVideoService } from "@/lib/video/config";
import { motionvidCapabilities } from "@/lib/video/motionvid";
import { publicJob } from "@/lib/video/status";
import { supabaseJobStore } from "@/lib/video/supabase-store";

export const metadata: Metadata = { title: "Chat", robots: { index: false } };

export default async function ChatThreadPage({ params }: PageProps<"/chat/[ref]">) {
  const { ref } = await params;
  const account = await getAccount();
  if (!account) redirect(`/login?next=/chat/${encodeURIComponent(ref)}`);
  if (!/^ERA-[A-Z0-9]{6}$/.test(ref)) notFound();

  // Ownership: the customer's own live project (RLS), not an admin view.
  const supabase = await supabaseServer();
  const { data: project } = await supabase.from("projects").select("ref, title").eq("ref", ref).eq("user_id", account.id).is("deleted_at", null).maybeSingle();
  if (!project) notFound();

  const service = getVideoService();
  let jobs = await supabaseJobStore.forProject(ref).catch(() => []);
  const title = (project.title as string).replace(/^(Motion graphics|Single graphic) · /, "");
  if (!jobs.length) {
    // A chat on the billing engine (plan credits).
    const ops = await projectOperations(account.id, ref);
    if (!ops.length) redirect(`/projects/${ref}`);
    const billing = await chatCredits(account.id);
    const versions = ops.map((o, i) => publicOperation(o, i + 1));
    const credits: ChatCredits = { engine: "billing", available: billing?.available ?? 0, unlimited: false, minimum: billing?.minimum ?? null };
    return (
      <ChatApp
        key={ref}
        initialRef={ref}
        initialVersions={versions}
        initialTitle={title}
        history={await chatHistory(account.id)}
        revisable={Boolean(billing) && versions[0]?.options.output === "motion"}
        revisionCredits={REVISION_CREDITS}
        enabled={Boolean(billing)}
        credits={credits}
      />
    );
  }
  if (service) jobs = await Promise.all(jobs.map((j) => service.touch(j).catch(() => j)));

  return (
    <ChatApp
      key={ref}
      initialRef={ref}
      initialVersions={jobs.map(publicJob)}
      initialTitle={title}
      history={await chatHistory(account.id)}
      revisable={Boolean(service?.accepting("revise")) && motionvidCapabilities.revise(jobs[0].options)}
      revisionCredits={REVISION_CREDITS}
      enabled={Boolean(service)}
      credits={{ engine: "studio", available: account.balance, unlimited: account.unlimited, minimum: null }}
    />
  );
}
