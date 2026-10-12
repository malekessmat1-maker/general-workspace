import "server-only";
import type { ChatSummary } from "@/components/chat/ChatApp";
import { supabaseServer } from "@/lib/supabase/server";

/** The signed-in customer's chats: projects made by the video service, newest first. */
export async function chatHistory(userId: string): Promise<ChatSummary[]> {
  const supabase = await supabaseServer();
  const { data } = await supabase
    .from("projects")
    .select("ref, title, created_at, video_jobs!inner(id)")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(50);
  return ((data ?? []) as { ref: string; title: string; created_at: string }[]).map((p) => ({
    ref: p.ref,
    title: p.title.replace(/^(Motion graphics|Single graphic) · /, ""),
    createdAt: p.created_at,
  }));
}
