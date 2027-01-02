import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Finishes (or fails and refunds) premium shots nobody is watching; does nothing when none are open.
crons.interval("premium shots sweep", { minutes: 2 }, internal.premiumSweep.tick, {});

// The public status page's health checks (Era Box, Epoch, storage), recorded so /status keeps a history.
crons.interval("status probe", { minutes: 5 }, internal.statusProbe.tick, {});

// Publishes scheduled social posts whose time has come and finishes ones a platform was still processing.
crons.interval("social posts", { minutes: 5 }, internal.socialDue.tick, {});

export default crons;
