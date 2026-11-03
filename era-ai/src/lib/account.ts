import "server-only";
import { currentUser, serverRpc, supabaseServer } from "@/lib/supabase/server";
import { displayCredits } from "@/lib/claude/credits";

export type Account = {
  id: string;
  email: string;
  name: string | null;
  /** Credits as the customer sees them (display credits, lib/claude/credits.ts: 10 stored tenths = 40), e.g. 500. One balance for VIVI jobs and studio projects. Display only. */
  balance: number;
  unlimited: boolean;
  priority: boolean;
  isAdmin: boolean;
  createdAt: string;
};

/** The signed-in visitor's profile and live credit balance, or null. */
async function walletBalance(userId: string): Promise<number> {
  try {
    const w = await serverRpc<{ balance_tenths: number }>("server_claude_wallet", { p_user_id: userId });
    return displayCredits(Number(w.balance_tenths ?? 0));
  } catch {
    return 0;
  }
}

export async function getAccount(): Promise<Account | null> {
  const user = await currentUser();
  if (!user) return null;
  const supabase = await supabaseServer();
  const [{ data: profile }, balance] = await Promise.all([
    supabase.from("profiles").select("email, full_name, unlimited, priority, is_admin, created_at").eq("id", user.id).single(),
    walletBalance(user.id),
  ]);
  if (!profile) return null;
  return {
    id: user.id,
    email: profile.email,
    name: profile.full_name,
    balance,
    unlimited: profile.unlimited,
    priority: profile.priority,
    isAdmin: profile.is_admin,
    createdAt: profile.created_at,
  };
}
