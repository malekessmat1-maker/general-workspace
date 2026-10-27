import { withEpoch } from "@/lib/epoch/server";

/** Export the latest Epoch-planned plan with Epoch's renderer (feature `export`). Era's own render stays the default. */
export const POST = withEpoch((r) => r.createExport);
