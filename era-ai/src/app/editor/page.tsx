import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ManualEditor } from "@/components/editor/ManualEditor";
import { EditorHome } from "@/components/editor/EditorHome";
import { getAccount } from "@/lib/account";
import { chatHistory } from "@/lib/chat-data";
import { isRowId } from "@/lib/ids";
import { motionSwitchedOn } from "@/lib/epoch/server";

export const metadata: Metadata = { title: "Editor", robots: { index: false } };

/**
 * The manual editor: `?job=<plan>` opens that version of an edit on the timeline, `?project=<export>` its latest
 * version. Without either, the start screen: recent projects, or footage to start from.
 */
export default async function EditorPage({ searchParams }: { searchParams: Promise<{ job?: string; project?: string }> }) {
  const account = await getAccount();
  const sp = await searchParams;
  const query = sp.job ? `?job=${encodeURIComponent(sp.job)}` : sp.project ? `?project=${encodeURIComponent(sp.project)}` : "";
  if (!account) redirect(`/login?next=${encodeURIComponent(`/editor${query}`)}`);
  const job = isRowId(sp.job) ? sp.job! : null;
  const project = isRowId(sp.project) ? sp.project! : null;
  if (job || project) return <ManualEditor jobId={job} projectId={project} />;
  const [history, motion] = await Promise.all([chatHistory(account.id), motionSwitchedOn(account).catch(() => false)]);
  return <EditorHome projects={history} motion={motion} />;
}
