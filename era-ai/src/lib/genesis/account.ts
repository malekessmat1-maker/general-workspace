import { GenesisClient, GenesisError } from "./client.ts";
import { genesisConfig, type GenesisConfig } from "./config.ts";
import { genesisOwnerId } from "./token.ts";

/**
 * Deleting an account in Era and in the editor (Genesis) as one step. The editor keeps the customer's recordings, photos,
 * clips, films, styles, names and voices on its own disk, so an account that is only gone here is not gone.
 *
 *   1. the editor closes the account: nothing new is taken in its name, nothing is erased yet
 *   2. Era removes the account; if it has to stay (a plan is still running), the editor opens it again
 *   3. the editor stops what is being made and erases everything
 *
 * If the third step fails, the editor finishes by itself within a day: a closed account is erased by its housekeeping.
 */
export type EditorErased =
  | "none" // no editor is connected
  | "erased"
  | "later"; // not confirmed yet

/** The editor could not be told, so nothing was deleted anywhere. */
export class EditorUnreachable extends Error {
  constructor() {
    super("The editor is not reachable right now, so your videos there could not be deleted. Nothing was deleted. Try again in a minute.");
  }
}

const ERASE_MS = 90_000; // stopping a film that is being drawn takes a few seconds, erasing long recordings a few more

export async function removeWithEditor<R extends { ok: boolean }>(
  accountId: string,
  remove: () => Promise<R>,
  cfg: GenesisConfig | null = genesisConfig(),
  fetcher?: typeof fetch,
): Promise<{ result: R; editor: EditorErased }> {
  if (!cfg) return { result: await remove(), editor: "none" };
  const editor = new GenesisClient(cfg, accountId, fetcher);
  let closed = false;
  try {
    await editor.closeAccount();
    closed = true;
  } catch (e) {
    // An editor from before this step existed answers 404 and can still erase. Switched off, it must not be in the way.
    const older = e instanceof GenesisError && (e.status === 404 || e.status === 405);
    if (!older && cfg.mode !== "off") throw new EditorUnreachable();
  }
  const open = async () => {
    if (closed) await editor.reopenAccount().catch(() => undefined); // it opens by itself when the account is used again
  };
  let result: R;
  try {
    result = await remove();
  } catch (e) {
    await open();
    throw e;
  }
  if (!result.ok) {
    await open();
    return { result, editor: "none" };
  }
  try {
    const patient = new GenesisClient({ ...cfg, timeoutMs: Math.max(cfg.timeoutMs, ERASE_MS) }, accountId, fetcher);
    if ((await patient.eraseAccount())?.verified_absent !== false) return { result, editor: "erased" };
    console.error("[account] the editor is still erasing", genesisOwnerId(accountId));
  } catch (e) {
    console.error("[account] the editor has not erased", genesisOwnerId(accountId), "yet:", (e as Error).message);
  }
  return { result, editor: "later" };
}
