import { withEpoch } from "@/lib/epoch/server";

/** One page of the style library (feature `editing`): `?family=&q=&cursor=&limit=`. */
export const GET = withEpoch((r) => r.styles);
