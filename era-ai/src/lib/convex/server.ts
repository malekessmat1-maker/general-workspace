import "server-only";
import { cache } from "react";
import { ConvexHttpClient } from "convex/browser";
import { fetchMutation, fetchQuery, fetchAction } from "convex/nextjs";
import type { FunctionReference, FunctionArgs, FunctionReturnType } from "convex/server";
import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { api } from "../../../convex/_generated/api";
import { convexUrl } from "@/lib/backend";
import { createGatewayRpc } from "./transport";

/**
 * Server-side Convex access for ERA_BACKEND=convex.
 *  - gatewayRpc: the token-gated server_* functions (what serverRpc calls on Supabase).
 *  - session*: the signed-in customer's own reads and changes (api.account.*), with the Convex Auth session token
 *    from the request cookies (what the RLS-bound Supabase client did).
 */

let http: ConvexHttpClient | null = null;
let rpc: ReturnType<typeof createGatewayRpc> | null = null;
let rpcToken = "";

export async function gatewayRpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const token = process.env.ERA_SERVER_TOKEN;
  if (!token) throw new Error("ERA_SERVER_TOKEN is not configured");
  const url = convexUrl();
  if (!url) throw new Error("NEXT_PUBLIC_CONVEX_URL is not configured");
  if (!rpc || rpcToken !== token || http?.url !== url) {
    http = new ConvexHttpClient(url);
    rpc = createGatewayRpc(http, token);
    rpcToken = token;
  }
  return rpc<T>(fn, args);
}

/** The Convex Auth JWT of this request (undefined when signed out). */
export async function sessionToken(): Promise<string | undefined> {
  try {
    return await convexAuthNextjsToken();
  } catch {
    return undefined; // outside a request (build time)
  }
}

const opts = async () => ({ url: convexUrl(), token: await sessionToken() });

export async function sessionQuery<Q extends FunctionReference<"query">>(ref: Q, args: FunctionArgs<Q>): Promise<FunctionReturnType<Q>> {
  return fetchQuery(ref, args, await opts());
}
export async function sessionMutation<M extends FunctionReference<"mutation">>(ref: M, args: FunctionArgs<M>): Promise<FunctionReturnType<M>> {
  return fetchMutation(ref, args, await opts());
}
export async function sessionAction<A extends FunctionReference<"action">>(ref: A, args: FunctionArgs<A>): Promise<FunctionReturnType<A>> {
  return fetchAction(ref, args, await opts());
}

export type ConvexProfile = NonNullable<FunctionReturnType<typeof api.account.profile>>;

/** The signed-in customer's profile (null when signed out or the token is no longer valid). Once per request. */
export const sessionProfile = cache(async (): Promise<ConvexProfile | null> => {
  const token = await sessionToken();
  if (!token) return null;
  try {
    return await fetchQuery(api.account.profile, {}, { url: convexUrl(), token });
  } catch {
    return null;
  }
});

export { api };
