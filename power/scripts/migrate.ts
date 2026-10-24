// Apply db/migrations/*.sql to DATABASE_URL (or local PGlite). Usage: npm run db:migrate
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

async function main() {
  const dir = path.join(process.cwd(), "db", "migrations");
  const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
  let query: (sql: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;
  let close = async () => {};
  if (process.env.DATABASE_URL) {
    const { default: postgres } = await import("postgres");
    const sql = postgres(process.env.DATABASE_URL, { max: 1, prepare: false });
    query = async (t, p = []) => (await sql.unsafe(t, p as never[])) as unknown as Record<string, unknown>[];
    close = async () => sql.end();
  } else {
    const { PGlite } = await import("@electric-sql/pglite");
    const pg = new PGlite(path.join(process.cwd(), ".data", "pglite"));
    query = async (t, p = []) => (await pg.query<Record<string, unknown>>(t, p)).rows;
    close = async () => pg.close();
  }
  await query(`create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())`);
  const done = new Set((await query(`select name from schema_migrations`)).map((r) => r.name as string));
  for (const f of files) {
    if (done.has(f)) continue;
    const text = await readFile(path.join(dir, f), "utf8");
    for (const stmt of text.split(/;\s*$/m).map((s) => s.trim()).filter(Boolean)) await query(stmt);
    await query(`insert into schema_migrations (name) values ($1)`, [f]);
    console.log("applied", f);
  }
  console.log("migrations up to date");
  await close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
