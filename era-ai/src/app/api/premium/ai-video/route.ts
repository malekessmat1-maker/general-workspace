import { aiVideoRoutes } from "@/lib/premium/server";

/** Which AI video tools you have (sketch → footage, effects, characters), their prices and the consent statement. */
export const GET = (req: Request) => aiVideoRoutes().availability(req);
