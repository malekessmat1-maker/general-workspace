import { cache } from "react";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { KEPT_IN, tongueOf } from "@/components/genesis/studio/say";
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
 * An invited customer starts every edit in the new editor: the general ways in (sign-in, Create, the chat's empty page) lead there, so that nobody gets the
 * earlier captions editor without knowing. The earlier chat stays open by name ("/chat?earlier=1"), and its finished conversations keep their own pages.
 */
export async function toNewEditor(said: Record<string, string | string[] | undefined> = {}) {
  if (said.earlier === "1") return;
  const account = await getAccount();
  if (account && genesisFor(account)) redirect("/genesis");
}

/** A sleeping editor is not waited for here: the page comes at once and says that the editor is waking up. */
const SOON_MS = 4_000;

/**
 * Does the running engine have the customer features of the new pages (GENESIS_FLAGS customer_v8, dna_v8)? An engine
 * without them keeps the earlier pages. An engine that does not answer gets the new pages, which say so and keep trying.
 */
export const newEditor = cache(async (account: { id: string; isAdmin: boolean; email: string }): Promise<boolean> => {
  try {
    const later = new Promise<"later">((done) => setTimeout(() => done("later"), SOON_MS));
    const s = await Promise.race([genesisFor(account)?.status(), later]);
    return s === "later" || Boolean(s?.features?.style_test?.available);
  } catch (e) {
    return !(e instanceof GenesisError && e.status === 404);
  }
});

/** The language the page is written in: the one somebody pressed, the one they wrote in, or the one of their browser. */
export async function pageTongue() {
  return tongueOf((await cookies()).get(KEPT_IN)?.value, (await headers()).get("accept-language"));
}
