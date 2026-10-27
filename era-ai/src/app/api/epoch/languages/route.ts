import { withEpoch } from "@/lib/epoch/server";

/** Epoch's languages (feature `languages`), through Era's server. */
export const GET = withEpoch((r) => r.languages);
