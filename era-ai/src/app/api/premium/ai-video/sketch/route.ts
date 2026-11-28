import { aiVideoRoutes } from "@/lib/premium/server";

export const maxDuration = 60;
/** A sketch as the first frame of realistic AI footage: a premium shot, charged and refunded like one. */
export const POST = (req: Request) => aiVideoRoutes().sketch(req);
