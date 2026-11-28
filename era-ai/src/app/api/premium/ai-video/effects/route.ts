import { aiVideoRoutes } from "@/lib/premium/server";

export const maxDuration = 60;
/** One of Era's AI effects on a picture or a frame: a premium shot, charged and refunded like one. */
export const POST = (req: Request) => aiVideoRoutes().effect(req);
