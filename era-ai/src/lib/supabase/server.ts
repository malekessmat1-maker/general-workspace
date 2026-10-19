import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { SUPABASE_KEY, SUPABASE_URL } from "./env";

/** Supabase client bound to the visitor's session cookies (Server Components, Route Handlers). */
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

/** Verified current user (validated with the Auth server, not just the cookie). */
export async function currentUser(): Promise<User | null> {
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

export async function serverRpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const token = process.env.ERA_SERVER_TOKEN;
  if (!token) throw new Error("ERA_SERVER_TOKEN is not configured");
  const { data, error } = await anonClient().rpc(fn, { p_token: token, ...args });
  if (error) throw new Error(`${fn}: ${error.message}`);
  return data as T;
}
