import { makeFunctionReference } from "convex/server";
import { ConvexError } from "convex/values";

/**
 * The server-RPC transport on Convex: `gateway:call` with ERA_SERVER_TOKEN (convex/gateway.ts) instead of
 * `supabase.rpc(fn, { p_token, ...args })`. Same function names, same p_* arguments, same JSON results, and the same
 * error shape the Supabase transport throws (`Error("<fn>: <message>")`), so every caller (serverRpc, claudeRpc,
 * renderRpc and the injected billing / Kashier / Epoch rpc) behaves the same on both backends.
 *
 * Pure (no server-only import, no env reads) so tests can drive it with a fake client.
 */

export const GATEWAY_CALL = makeFunctionReference<"mutation", { token: string; fn: string; args?: Record<string, unknown> }, unknown>("gateway:call");

/** The part of ConvexHttpClient this needs. */
export type GatewayClient = {
  mutation(ref: typeof GATEWAY_CALL, args: { token: string; fn: string; args?: Record<string, unknown> }, options?: { skipQueue: boolean }): Promise<unknown>;
};

/** An RPC failure: the message keeps the Supabase transport's "<fn>: <message>" form; `code` is the SQLSTATE the function raised. */
export class RpcError extends Error {
  readonly code: string | null;
  constructor(fn: string, message: string, code: string | null) {
    super(`${fn}: ${message}`);
    this.name = "RpcError";
    this.code = code;
  }
}

/**
 * What a Convex failure says, without the client's framing. ConvexError carries `{ code, message }`
 * (convex/lib/util.ts fail()); anything else is an Error whose message Convex prefixes with
 * "[CONVEX M(gateway:call)] [Request ID: …] Server Error" and "Uncaught Error: ".
 */
export function convexErrorParts(err: unknown): { message: string; code: string | null } {
  if (err instanceof ConvexError) {
    const data = err.data as unknown;
    if (typeof data === "string") return { message: data, code: null };
    if (data && typeof data === "object") {
      const d = data as { message?: unknown; code?: unknown };
      return { message: typeof d.message === "string" ? d.message : JSON.stringify(data), code: typeof d.code === "string" ? d.code : null };
    }
  }
  const raw = err instanceof Error ? err.message : String(err);
  const message = raw
    .replace(/^\[CONVEX [^\]]*\]\s*/, "")
    .replace(/^\[Request ID: [^\]]*\]\s*/, "")
    .replace(/^Server Error\s*/, "")
    .replace(/^Uncaught (\w*Error): /, "")
    .split("\n")[0]
    .trim();
  return { message: message || "Server Error", code: null };
}

/**
 * Arguments as the Supabase client sent them: JSON (undefined fields dropped, undefined in arrays → null, Dates →
 * ISO strings). Convex rejects undefined values, so this keeps call sites unchanged.
 */
export function jsonArgs(args: Record<string, unknown>): Record<string, unknown> {
  return JSON.parse(JSON.stringify(args ?? {})) as Record<string, unknown>;
}

export function createGatewayRpc(client: GatewayClient, token: string) {
  return async function gatewayRpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
    let out: unknown;
    try {
      // skipQueue: the HTTP client serialises mutations by default; a server handles many requests at once.
      out = await client.mutation(GATEWAY_CALL, { token, fn, args: jsonArgs(args) }, { skipQueue: true });
    } catch (err) {
      const { message, code } = convexErrorParts(err);
      throw new RpcError(fn, message, code);
    }
    return (out ?? null) as T;
  };
}
