import "server-only";
import type { ChatSummary } from "@/components/chat/ChatApp";
import { serverRpc, supabaseServer } from "@/lib/supabase/server";

const clean = (title: string) => title.replace(/^(Motion graphics|Single graphic) · /, "");

/** The signed-in customer's chats, newest first: studio-credit videos and (when installed) plan-credit videos. */
export async function chatHistory(userId: string): Promise<ChatSummary[]> {
  const supabase = await supabaseServer();
  const [{ data }, billing] = await Promise.all([
    supabase
      .from("projects")
      .select("ref, title, created_at, video_jobs!inner(id)")
      .eq("user_id", userId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(50),
    serverRpc<{ ref: string; title: string; created_at: string }[]>("server_billing_chat_projects", { p_user_id: userId, p_limit: 50 }).catch(() => []),
  ]);
  const all = [...((data ?? []) as { ref: string; title: string; created_at: string }[]), ...(billing ?? [])];
  const seen = new Set<string>();
  return all
    .filter((p) => (seen.has(p.ref) ? false : (seen.add(p.ref), true)))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 50)
    .map((p) => ({ ref: p.ref, title: clean(p.title), createdAt: p.created_at }));
}
