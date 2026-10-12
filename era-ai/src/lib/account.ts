import "server-only";
import { type Resolution, maxResolutionFor } from "@/content/pricing";
import { currentUser, supabaseServer } from "@/lib/supabase/server";

export type Account = {
  id: string;
  email: string;
  name: string | null;
  balance: number;
  unlimited: boolean;
  priority: boolean;
  isAdmin: boolean;
  createdAt: string;
  /** Highest export resolution unlocked by the packs this account has bought. */
  maxResolution: Resolution;
};

/** The signed-in visitor's profile and live credit balance, or null. */
export async function getAccount(): Promise<Account | null> {
  const user = await currentUser();
  if (!user) return null;
  const supabase = await supabaseServer();
  const [{ data: profile }, { data: balance }, { data: orders }] = await Promise.all([
    supabase.from("profiles").select("email, full_name, unlimited, priority, is_admin, created_at").eq("id", user.id).single(),
    supabase.rpc("credit_balance"),
    // Row-level security returns only this user's own orders.
    supabase.from("orders").select("product_id"),
  ]);
  if (!profile) return null;
  return {
    id: user.id,
    email: profile.email,
    name: profile.full_name,
    balance: Number(balance ?? 0),
    unlimited: profile.unlimited,
    priority: profile.priority,
    isAdmin: profile.is_admin,
    createdAt: profile.created_at,
    maxResolution: maxResolutionFor((orders ?? []).map((o: { product_id: string }) => o.product_id), profile.unlimited || profile.is_admin),
  };
}
