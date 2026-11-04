import { premiumRoutes } from "@/lib/premium/server";

/** Premium AI video for /admin: the switch, the spend caps and the estimated provider spend today / this month. Admins only. */
export const GET = () => premiumRoutes().admin();
