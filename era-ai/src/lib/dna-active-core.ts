import { parseDna, type Dna } from "./dna.ts";

/**
 * Which Era DNA profile an account uses for every edit, stored with the account's records (records/<user>/prefs/
 * active-dna.json → { id }), next to the profiles themselves (records/<user>/dna/<id>.json). Isomorphic and
 * dependency-injected so it's tested without storage; lib/dna-active.ts binds it to the records store.
 */

export const ACTIVE_DNA_RECORD = "active-dna";
export type ActiveDnaPointer = { id: string; setAt: string };
export type RecordReader = (collection: "dna" | "prefs", name: string) => Promise<unknown>;

const DNA_ID = /^dna_[a-z0-9]{6,24}$/;

/** The account's active DNA profile, or null (none chosen, deleted since, or unreadable). Never throws. */
export async function activeDnaFrom(read: RecordReader): Promise<Dna | null> {
  try {
    const ptr = (await read("prefs", ACTIVE_DNA_RECORD)) as Partial<ActiveDnaPointer> | null;
    if (!ptr || typeof ptr.id !== "string" || !DNA_ID.test(ptr.id)) return null;
    const stored = (await read("dna", ptr.id)) as { dna?: unknown } | null;
    return stored ? parseDna(stored.dna) : null;
  } catch {
    return null;
  }
}

export const isDnaId = (id: unknown): id is string => typeof id === "string" && DNA_ID.test(id);
