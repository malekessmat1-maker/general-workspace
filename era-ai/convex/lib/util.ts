import { ConvexError, v, type Validator } from "convex/values";
import type { Doc, Id, TableNames } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

/** Postgres-style failure. `code` keeps the SQLSTATE the SQL raised (22023 invalid input, 42501 forbidden, P0002 not found). */
export function fail(message: string, code = "P0001"): never {
  throw new ConvexError({ code, message });
}

export const nowIso = () => new Date(Date.now()).toISOString();
export const iso = (ms: number) => new Date(ms).toISOString();
export const ms = (s: string) => Date.parse(s);
/** UTC calendar day of an ISO time (or now). */
export const utcDay = (at: string | number = Date.now()) => new Date(typeof at === "string" ? Date.parse(at) : at).toISOString().slice(0, 10);
export const monthOf = (day: string) => `${day.slice(0, 7)}-01`;
export const dayStart = (day: string) => `${day}T00:00:00.000Z`;
export const nextDay = (day: string) => utcDay(Date.parse(dayStart(day)) + 86_400_000);
/** Days from `day` to the end of its month, today included (Postgres: next month's first − day). */
export function daysLeftInMonth(day: string): number {
  const d = new Date(dayStart(day));
  const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
  return Math.round((next - d.getTime()) / 86_400_000);
}
export const addMinutes = (at: string, minutes: number) => iso(ms(at) + minutes * 60_000);
export const addHours = (at: string, hours: number) => addMinutes(at, hours * 60);
export const addDays = (at: string, days: number) => addMinutes(at, days * 1440);

/** Convert a timestamp argument (ISO string from the app, any offset) to the stored form. */
export function normTime(s: string | null | undefined): string | null {
  if (s === null || s === undefined) return null;
  const t = Date.parse(s);
  if (Number.isNaN(t)) fail("invalid timestamp", "22007");
  return iso(t);
}

export const left = (s: string | null | undefined, n: number) => (s === null || s === undefined ? null : s.slice(0, n));
export const clamp = (x: number, lo: number, hi: number) => Math.min(Math.max(x, lo), hi);

// USD amounts: integer micro-dollars inside Convex, numbers (USD) at the RPC boundary.
export const toMicro = (usd: number) => Math.round(usd * 1_000_000);
export const fromMicro = (m: number | null) => (m === null ? null : m / 1_000_000);

// Argument validators for RPCs (the app passes null for "not given").
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- any value type is allowed
export const opt = <T extends Validator<any, "required", any>>(t: T) => v.optional(v.union(t, v.null()));
export const S = v.string();
export const N = v.number();
export const B = v.boolean();
export const A = v.any();
export const oS = opt(v.string());
export const oN = opt(v.number());
export const oB = opt(v.boolean());
export const oA = opt(v.any());

type Ctx = QueryCtx | MutationCtx;

/** A document by its Convex id or its Supabase uuid (`legacy_id`). */
export async function byRef<T extends TableNames>(ctx: Ctx, table: T, ref: string | null | undefined): Promise<Doc<T> | null> {
  if (!ref) return null;
  const id = ctx.db.normalizeId(table, ref);
  if (id) return (await ctx.db.get(id)) as Doc<T> | null;
  // every table that has legacy ids declares a by_legacy_id index
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the table is a parameter; every table with legacy ids has this index
  return (await (ctx.db.query(table) as any).withIndex("by_legacy_id", (q: any) => q.eq("legacy_id", ref)).first()) as Doc<T> | null;
}

export const userByRef = (ctx: Ctx, ref: string | null | undefined) => byRef(ctx, "users", ref);

export async function requireUser(ctx: Ctx, ref: string | null | undefined, message = "unknown user"): Promise<Doc<"users">> {
  const u = await userByRef(ctx, ref);
  if (!u) fail(message, "P0002");
  return u;
}

/** The id form other systems saw for this user (storage keys, Stripe metadata): the Supabase uuid when migrated. */
export const ownerKey = (u: Pick<Doc<"users">, "_id" | "legacy_id">) => u.legacy_id ?? u._id;

/** An id string an RPC returns for a document: its Convex id. */
export const idOf = (d: { _id: string }) => d._id;

export function assertActor(actor: string | null | undefined, reason: string | null | undefined) {
  if (!actor || actor.trim().length === 0 || actor.length > 200) fail("an actor is required", "22023");
  if (!reason || reason.trim().length < 3 || reason.length > 500) fail("a reason is required", "22023");
}

/** Constant-time string comparison (for the server token). */
export function safeEqual(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

/**
 * Server token check (replaces private.server_secret). Either ERA_SERVER_TOKEN (the token itself) or
 * ERA_SERVER_TOKEN_SHA256 (its lowercase hex SHA-256, so the deployment never stores the raw token) must be set.
 */
export async function assertServerToken(token: string | null | undefined) {
  const secret = process.env.ERA_SERVER_TOKEN;
  const digest = process.env.ERA_SERVER_TOKEN_SHA256?.trim().toLowerCase();
  if (!token || token.length < 16) fail("forbidden", "42501");
  if (secret && secret.length >= 16 && safeEqual(token!, secret)) return;
  if (digest && /^[0-9a-f]{64}$/.test(digest)) {
    const got = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token!)))]
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    if (safeEqual(got, digest)) return;
  }
  fail("forbidden", "42501");
}

/** to_jsonb(row): the document with `id` instead of `_id` and without Convex/legacy internals. */
export function rowJson<T extends { _id: string; _creationTime: number; legacy_id?: string | null }>(d: T): Record<string, unknown> {
  const { _id, _creationTime, legacy_id, ...rest } = d;
  void _creationTime;
  void legacy_id;
  return { id: _id, ...rest };
}

export type { Id };
