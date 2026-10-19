/** Calls a token-gated `public.server_*` database function (serverRpc on the server; a direct connection in tests). */
export type Rpc = <T = unknown>(fn: string, args: Record<string, unknown>) => Promise<T>;
