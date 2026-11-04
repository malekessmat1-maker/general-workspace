import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Finishes (or fails and refunds) premium shots nobody is watching; does nothing when none are open.
crons.interval("premium shots sweep", { minutes: 2 }, internal.premiumSweep.tick, {});

export default crons;
