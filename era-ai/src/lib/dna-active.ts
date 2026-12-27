import "server-only";
import type { Dna } from "./dna";
import { activeDnaFrom } from "./dna-active-core";
import { readRecord, recordsAvailable } from "./storage/records";

/** The account's active Era DNA (PUT /api/dna/active), read on the server for every new edit; null when none. */
export async function activeDnaFor(userId: string): Promise<Dna | null> {
  if (!recordsAvailable()) return null;
  return activeDnaFrom((collection, name) => readRecord(userId, collection, name));
}
