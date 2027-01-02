import "server-only";
import type { ChatSummary } from "@/components/chat/ChatApp";
import { claudeRpc } from "@/lib/claude/server";
import { displayCredits } from "@/lib/claude/credits";

/** The signed-in customer's chats (VIVI edit plans), newest first. Empty when the Claude tables aren't installed. */
export async function chatHistory(userId: string): Promise<ChatSummary[]> {
  const rows = await claudeRpc<{ id: string; title: string; created_at: string }[]>("server_claude_chats", { p_user_id: userId, p_limit: 50 }).catch(() => []);
  return (rows ?? []).map((r) => ({ id: r.id, title: r.title, createdAt: r.created_at }));
}

/** balance is in display credits (10 stored tenths = 40). */
export type ChatWallet = { balance: number; exportsToday: number; exportLimit: number; unlimited?: boolean };

/** The customer's Claude credits, or null when they can't be read (never shown as 0). */
export async function chatWallet(userId: string): Promise<ChatWallet | null> {
  try {
    const w = await claudeRpc<{ balance_tenths: number; exports_today: number; export_limit: number; unlimited?: boolean }>("server_claude_wallet", { p_user_id: userId });
    return { balance: displayCredits(w.balance_tenths), exportsToday: w.exports_today, exportLimit: w.export_limit, unlimited: w.unlimited ?? false };
  } catch {
    return null;
  }
}
