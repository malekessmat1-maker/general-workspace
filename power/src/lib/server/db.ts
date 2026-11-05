import "server-only";
import { readdir, readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { cloudflareRequestContext, onCloudflare, onHostedPlatform } from "./runtime";

// One SQL code path for every environment:
//   DATABASE_URL set → PostgreSQL via `postgres` (Supabase, Neon, RDS…), over TCP — also on Cloudflare Workers
//   otherwise        → embedded PGlite persisted in ./.data/pglite (local dev only; never bundled into the Worker)
//
// Migrations: applied here on first use everywhere except Cloudflare Workers, which can't read db/migrations at
// runtime. There, run `npm run db:migrate` once per release (laptop or CI) and this module only checks the schema.

type Row = Record<string, unknown>;
interface Driver {
  query<T = Row>(sql: string, params?: unknown[]): Promise<T[]>;
}

const g = globalThis as unknown as { __powerDb?: Promise<Driver> };

/** Thrown on Vercel / Cloudflare when no DATABASE_URL is set (the embedded dev database can't run there). */
export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super("DATABASE_URL is required in deployed environments (PGlite is local-only).");
  }
}

export const dbMode = () => (process.env.DATABASE_URL ? "postgres" : "pglite");

/** False on Vercel / Cloudflare until DATABASE_URL is set (the embedded dev database only runs locally). */
export const databaseAvailable = () => Boolean(process.env.DATABASE_URL) || !onHostedPlatform();

/** Newest file in db/migrations, inlined at build time by next.config.ts (used where migrations can't run). */
const LATEST_MIGRATION = process.env.POWER_LATEST_MIGRATION || "";

/**
 * Cloudflare Workers can't share a socket between requests ("Cannot perform I/O on behalf of a different request"),
 * so each request gets its own small `postgres` client, keyed on the request's ExecutionContext.
 */
async function createCloudflareDriver(url: string): Promise<Driver> {
  const { default: postgres } = await import("postgres");
  type Sql = ReturnType<typeof postgres>;
  const perRequest = new WeakMap<object, Sql>();
  const open = () => postgres(url, { max: 5, prepare: false, idle_timeout: 10, connect_timeout: 10 });
  let outsideRequest: Sql | null = null;
  const client = () => {
    const ctx = cloudflareRequestContext()?.ctx;
    if (!ctx) return (outsideRequest ??= open());
    let sql = perRequest.get(ctx);
    if (!sql) {
      sql = open();
      perRequest.set(ctx, sql);
    }
    return sql;
  };
  return {
    async query<T>(text: string, params: unknown[] = []) {
      return (await client().unsafe(text, params as never[])) as unknown as T[];
    },
  };
}

async function createDriver(): Promise<Driver> {
  if (process.env.DATABASE_URL && onCloudflare()) return createCloudflareDriver(process.env.DATABASE_URL);
  if (process.env.DATABASE_URL) {
    const { default: postgres } = await import("postgres");
    const sql = postgres(process.env.DATABASE_URL, { max: 5, prepare: false });
    return {
      async query<T>(text: string, params: unknown[] = []) {
        return (await sql.unsafe(text, params as never[])) as unknown as T[];
      },
    };
  }
  if (onHostedPlatform()) throw new DatabaseNotConfiguredError();
  const { PGlite } = await import("@electric-sql/pglite");
  const dir = path.join(process.cwd(), ".data", "pglite");
  await mkdir(dir, { recursive: true });
  const pg = new PGlite(dir);
  await pg.waitReady;
  return {
    async query<T>(text: string, params: unknown[] = []) {
      const res = await pg.query<T>(text, params);
      return res.rows;
    },
  };
}

async function migrate(driver: Driver) {
  await driver.query(`create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())`);
  const dir = path.join(process.cwd(), "db", "migrations");
  const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
  const done = new Set((await driver.query<{ name: string }>(`select name from schema_migrations`)).map((r) => r.name));
  for (const f of files) {
    if (done.has(f)) continue;
    const sql = await readFile(path.join(dir, f), "utf8");
    for (const stmt of sql.split(/;\s*$/m).map((s) => s.trim()).filter(Boolean)) {
      await driver.query(stmt);
    }
    await driver.query(`insert into schema_migrations (name) values ($1)`, [f]);
  }
}

/** Cloudflare: refuse to run against a database that `npm run db:migrate` hasn't brought up to date. */
async function assertMigrated(driver: Driver) {
  const rows = await driver
    .query<{ name: string }>(`select name from schema_migrations order by name desc limit 1`)
    .catch(() => null);
  const latest = rows?.[0]?.name;
  if (!latest || (LATEST_MIGRATION && latest < LATEST_MIGRATION)) {
    throw new Error(
      `Database schema is not up to date (have ${latest ?? "none"}, need ${LATEST_MIGRATION || "any"}). ` +
        "Run `DATABASE_URL=… npm run db:migrate` once, then retry.",
    );
  }
}

async function init() {
  const driver = await createDriver();
  if (onCloudflare()) await assertMigrated(driver);
  else await migrate(driver);
  const { seed } = await import("./seed");
  await seed(driver);
  return driver;
}

export function db(): Promise<Driver> {
  if (!g.__powerDb) {
    g.__powerDb = init().catch((e) => {
      g.__powerDb = undefined;
      throw e;
    });
  }
  return g.__powerDb;
}

export async function q<T = Row>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await db()).query<T>(sql, params);
}

export async function one<T = Row>(sql: string, params: unknown[] = []): Promise<T | null> {
  const rows = await q<T>(sql, params);
  return rows[0] ?? null;
}

export const id = (prefix: string) => `${prefix}_${randomBytes(9).toString("base64url")}`;

export type { Driver };
