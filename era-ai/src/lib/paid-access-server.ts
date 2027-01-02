import "server-only";
import { serverRpc } from "@/lib/supabase/server";
import { mayStart, openToEveryone, type PaidPerson } from "@/lib/paid-access";

/** May this customer start paid work? Asked with the account's id, never with an email the request brought along. */
export async function paidAllowed(userId: string): Promise<boolean> {
  if (openToEveryone()) return true;
  return mayStart(await serverRpc<PaidPerson | null>("server_paid_person", { p_user_id: userId }).catch(() => null));
}
