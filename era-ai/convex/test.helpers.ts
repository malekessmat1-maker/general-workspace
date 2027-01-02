/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import schema from "./schema";
import { HAIKU, OPUS, SONNET } from "../src/lib/claude/models.ts";

export { HAIKU, OPUS, SONNET };

/** Shared test setup (two dots in the name: Convex never deploys this file). */
export const modules = import.meta.glob("./**/*.ts");
export const TOKEN = "test-server-token-0123456789abcdef";
process.env.ERA_SERVER_TOKEN = TOKEN;

export function setup() {
  return convexTest(schema, modules);
}
export type T = ReturnType<typeof setup>;

/** server_* through the gateway, exactly as the Next.js server will call it. */
export function rpc(t: T) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- tests read loosely typed RPC results
  return <R = any>(fn: string, args: Record<string, unknown> = {}) => t.mutation(api.gateway.call, { token: TOKEN, fn, args }) as Promise<R>;
}

/** A customer. Returns their uuid: the id the app (and every RPC) uses for them. */
export async function newUser(t: T, o: { email?: string; unlimited?: boolean; admin?: boolean; legacy?: string } = {}): Promise<string> {
  const uuid = o.legacy ?? crypto.randomUUID();
  await t.run((ctx) =>
    ctx.db.insert("users", {
      email: o.email ?? `u${Math.random().toString(36).slice(2, 10)}@example.test`, full_name: null, is_admin: o.admin ?? false, unlimited: o.unlimited ?? false,
      priority: false, created_at: new Date().toISOString(), legacy_id: uuid,
    }),
  );
  return uuid;
}

/** The Convex document id of a customer (for sessions and direct reads). */
export async function idOf(t: T, uuid: string): Promise<Id<"users">> {
  return t.run(async (ctx) => (await ctx.db.query("users").withIndex("by_legacy_id", (q) => q.eq("legacy_id", uuid)).unique())!._id);
}

/** The browser of a signed-in customer: a sign-in key is only good together with the session it was made for. */
export async function signedInAs(t: T, id: Id<"users">) {
  const session = await t.run((ctx) => ctx.db.insert("authSessions", { userId: id, expirationTime: Date.now() + 3_600_000 }));
  return t.withIdentity({ subject: `${id}|${session}`, issuer: "https://test.convex.site" });
}

/** Sets the monthly ceiling (USD) the governor works from. */
export async function ceiling(t: T, usd: number) {
  await rpc(t)("server_claude_admin_set_ceiling", { p_value: usd, p_actor: "ops@example.test" });
}

/** Credits by operator adjustment (tenths). */
export async function fund(t: T, user: string, tenths: number) {
  await rpc(t)("server_claude_admin_adjust", { p_user_id: user, p_delta_tenths: tenths, p_actor: "ops@example.test", p_reason: "test credits" });
}

/** Worst-case cost per model (USD), as the app passes it in p_est. */
export const EST = (usd: number) => ({ [HAIKU]: usd, [SONNET]: usd, [OPUS]: usd });

/** A job request with sensible defaults. */
export const job = (user: string, o: Record<string, unknown> = {}) => ({
  p_user_id: user, p_kind: "caption_only", p_job_type: "export", p_parent_job_id: null, p_model: SONNET, p_est: EST(0.5), p_allow_downgrade: false,
  p_input: { prompt: "Captions please" }, p_client_request_id: null, p_byok: false, ...o,
});
