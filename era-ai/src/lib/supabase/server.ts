import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { onConvex } from "@/lib/backend";
import { gatewayRpc, sessionProfile } from "@/lib/convex/server";
import { SUPABASE_KEY, SUPABASE_URL } from "./env";

/**
 * The app's server-side data and session entry points. Each routes by the backend switch (lib/backend.ts):
 * Supabase (default) or Convex (ERA_BACKEND=convex). Callers don't change.
 */

/** The signed-in customer as the app uses it: `id` is the customer's uuid on both backends. */
export type AppUser = { id: string; email?: string | null };

/** Supabase only (the Convex equivalents are in lib/data.ts). Supabase client bound to the visitor's session cookies (Server Components, Route Handlers). */
export async function supabaseServer(): Promise<SupabaseClient> {
  const store = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Called from a Server Component: the proxy refreshes cookies instead.
        }
      },
    },
  });
}

/**
 * Verified current user (validated with the Auth server, not just the cookie). On Convex: the Convex Auth session
 * (the JWT is verified by the deployment), identified by the account's uuid (api.account.profile).
 */
export async function currentUser(): Promise<AppUser | null> {
  if (onConvex()) {
    const p = await sessionProfile();
    return p ? { id: p.id, email: p.email } : null;
  }
  return supabaseUser();
}

async function supabaseUser(): Promise<User | null> {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

let anon: SupabaseClient | null = null;

/**
 * Session-less client for the token-gated `server_*` database functions.
 * The token never leaves the server; every call goes through `serverRpc`.
 */
function anonClient(): SupabaseClient {
  anon ??= createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  return anon;
}

export function serverTokenConfigured(): boolean {
  return Boolean(process.env.ERA_SERVER_TOKEN);
}

/**
 * A token-gated server_* function. Supabase: `rpc(fn, { p_token, ...args })`. Convex: `gateway:call` (same name, same
 * arguments and result; failures throw the same "<fn>: <message>" error, lib/convex/transport.ts).
 */
export async function serverRpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const token = process.env.ERA_SERVER_TOKEN;
  if (!token) throw new Error("ERA_SERVER_TOKEN is not configured");
  if (onConvex()) return gatewayRpc<T>(fn, args);
  const { data, error } = await anonClient().rpc(fn, { p_token: token, ...args });
  if (error) throw new Error(`${fn}: ${error.message}`);
  return data as T;
}
