import { withEpoch } from "@/lib/epoch/server";

/** The creator's brand kit (feature `editing`). */
export const GET = withEpoch((r) => r.getBrand);
/** `{ kit }` saves it; `{ kit: null }` removes it and its logo. */
export const PUT = withEpoch((r) => r.putBrand);
