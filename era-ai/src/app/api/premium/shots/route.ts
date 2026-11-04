import { premiumRoutes } from "@/lib/premium/server";

export const maxDuration = 300;

/** Your latest premium AI video shots (`?availability=1`: whether you can make one, and what it costs). */
export const GET = (req: Request) => premiumRoutes().list(req);

/** Start a premium AI video shot: charged now, refunded once if it fails. */
export const POST = (req: Request) => premiumRoutes().create(req);
