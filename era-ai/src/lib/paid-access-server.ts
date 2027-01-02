import "server-only";
import { ownProfile } from "@/lib/data";
import { serverRpc } from "@/lib/supabase/server";
import { mayStart, openToEveryone, type PaidPerson } from "@/lib/paid-access";

/**
 * May this customer start paid work? Asked with the account's id, never with an email the request brought along. A database that does not know the question
 * yet (it is put online apart from the site) is asked for the profile of the signed-in customer instead, which counts only when it is this same account.
 */
export async function paidAllowed(userId: string): Promise<boolean> {
  if (openToEveryone()) return true;
  const person = await serverRpc<PaidPerson | null>("server_paid_person", { p_user_id: userId }).catch(() => ownProfile(userId).catch(() => null));
  return mayStart(person);
}
