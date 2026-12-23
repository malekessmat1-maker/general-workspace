import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { getAccount } from "@/lib/account";
import { GenesisError } from "./client";
import { genesisFor } from "./manage";

/** For the editor's pages: a signed-in customer who may see Genesis, or the login page, or "not found". */
export async function editorAccount(path: string) {
  const account = await getAccount();
  if (!account) redirect(`/login?next=${encodeURIComponent(path)}`);
  const client = genesisFor(account);
  if (!client) notFound();
  return { account, client };
}

/**
 * Does the running engine have the customer features of the new pages (GENESIS_FLAGS customer_v8, dna_v8)? An engine
 * without them keeps the earlier pages. An engine that does not answer gets the new pages, which say so and keep trying.
 */
export const newEditor = cache(async (account: { id: string; isAdmin: boolean; email: string }): Promise<boolean> => {
  try {
    const s = await genesisFor(account)?.status();
    return Boolean(s?.features?.style_test?.available);
  } catch (e) {
    return !(e instanceof GenesisError && e.status === 404);
  }
});
