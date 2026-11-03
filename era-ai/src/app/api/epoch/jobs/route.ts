import { withEpoch } from "@/lib/epoch/server";

/** The Epoch jobs of one of your VIVI plans (`?sourceJobId=`) and what can be started from it. */
export const GET = withEpoch((r) => r.listJobs);
