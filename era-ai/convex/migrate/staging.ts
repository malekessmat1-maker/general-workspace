import { v } from "convex/values";
import { internal } from "../_generated/api";
import { httpAction, internalAction, internalMutation, internalQuery } from "../_generated/server";
import { ORDER, SELF_REFERENCING } from "./import";

/**
 * One-off staging for the Supabase → Convex copy while the Supabase API gateway is unavailable.
 *
 * The database posts each table's JSONL (row_to_json per line) to POST /migrate/stage?table=<schema.table>, only while the
 * deployment env var ERA_STAGING_OPEN is "1". Staged files are never imported on trust: `importStaged` takes the SHA-256 of
 * every table as computed inside Supabase and imports only files whose own digest matches, so anything posted by someone
 * else, or truncated on the way, is ignored. Turn ERA_STAGING_OPEN off and run `clear` when the copy is done.
 */

const MAX_STAGE_BYTES = 8_000_000;
const TABLE = /^[a-z_]+\.[a-z0-9_]+$/;

function hex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const stage = httpAction(async (ctx, req) => {
  if (process.env.ERA_STAGING_OPEN !== "1") return new Response("Not found", { status: 404 });
  const table = new URL(req.url).searchParams.get("table") ?? "";
  if (!TABLE.test(table)) return new Response("Bad table", { status: 400 });
  const body = await req.arrayBuffer();
  if (body.byteLength === 0 || body.byteLength > MAX_STAGE_BYTES) return new Response("Bad size", { status: 413 });
  const sha256 = hex(await crypto.subtle.digest("SHA-256", body));
  const storageId = await ctx.storage.store(new Blob([body], { type: "application/x-ndjson" }));
  await ctx.runMutation(internal.migrate.staging.record, { table, sha256, bytes: body.byteLength, storageId });
  return Response.json({ table, sha256, bytes: body.byteLength });
});

export const record = internalMutation({
  args: { table: v.string(), sha256: v.string(), bytes: v.number(), storageId: v.id("_storage") },
  returns: v.null(),
  handler: async (ctx, a) => {
    await ctx.db.insert("migrationStaging", { ...a, receivedAt: Date.now() });
    return null;
  },
});

export const list = internalQuery({
  args: {},
  returns: v.array(v.object({ table: v.string(), sha256: v.string(), bytes: v.number(), receivedAt: v.number() })),
  handler: async (ctx) =>
    (await ctx.db.query("migrationStaging").take(500)).map(({ table, sha256, bytes, receivedAt }) => ({ table, sha256, bytes, receivedAt })),
});

/** The staged file for a table whose digest matches, or null. */
export const findVerified = internalQuery({
  args: { table: v.string(), sha256: v.string() },
  returns: v.union(v.id("_storage"), v.null()),
  handler: async (ctx, a) => {
    const docs = await ctx.db
      .query("migrationStaging")
      .withIndex("by_table_sha", (q) => q.eq("table", a.table).eq("sha256", a.sha256))
      .take(1);
    return docs[0]?.storageId ?? null;
  },
});

type Row = Record<string, unknown>;
const sortKey = (row: Row): [string, string] => [
  String(row.created_at ?? row.received_at ?? row.granted_at ?? row.reported_at ?? ""),
  typeof row.id === "number" ? String(row.id).padStart(20, "0") : String(row.id ?? ""),
];

/**
 * Imports the verified staged files in the import order (same batching and passes as convex/migrate/run.script.mjs).
 * `expected` maps "schema.table" → SHA-256 computed in Supabase; tables without a verified file are reported, not imported.
 */
export const importStaged = internalAction({
  args: { expected: v.record(v.string(), v.string()), batchBytes: v.optional(v.number()) },
  returns: v.object({ summary: v.record(v.string(), v.number()), missing: v.array(v.string()) }),
  handler: async (ctx, a) => {
    const batchBytes = a.batchBytes ?? 900_000;
    const summary: Record<string, number> = {};
    const missing: string[] = [];
    for (const source of ORDER) {
      const sha = a.expected[source];
      if (!sha) continue;
      const storageId = await ctx.runQuery(internal.migrate.staging.findVerified, { table: source, sha256: sha });
      if (!storageId) {
        missing.push(source);
        continue;
      }
      const blob = await ctx.storage.get(storageId);
      if (!blob) {
        missing.push(source);
        continue;
      }
      const text = await blob.text();
      if (hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))) !== sha) {
        missing.push(source);
        continue;
      }
      const rows = text
        .split("\n")
        .filter((l) => l.trim())
        .map((l) => JSON.parse(l) as Row);
      rows.sort((x, y) => {
        const [x1, x2] = sortKey(x);
        const [y1, y2] = sortKey(y);
        return x1 < y1 ? -1 : x1 > y1 ? 1 : x2 < y2 ? -1 : x2 > y2 ? 1 : 0;
      });
      const passes = SELF_REFERENCING.includes(source) ? 2 : 1;
      for (let pass = 1; pass <= passes; pass++) {
        let batch: Row[] = [];
        let bytes = 0;
        const flush = async () => {
          if (!batch.length) return;
          const counts = (await ctx.runMutation(internal.migrate.import.importRows, { source, rows: batch })) as Record<string, number>;
          for (const [k, n] of Object.entries(counts)) summary[`${source} ${k}`] = (summary[`${source} ${k}`] ?? 0) + n;
          batch = [];
          bytes = 0;
        };
        for (const row of rows) {
          const size = JSON.stringify(row).length;
          if (batch.length && (bytes + size > batchBytes || batch.length >= 200)) await flush();
          batch.push(row);
          bytes += size;
        }
        await flush();
      }
    }
    return { summary, missing };
  },
});

/** Archive rows of one verified staged table verbatim into legacyArchive (idempotent: replaces that source's rows). */
export const archiveRows = internalMutation({
  args: { source: v.string(), rows: v.array(v.any()), replace: v.boolean() },
  returns: v.number(),
  handler: async (ctx, a) => {
    if (a.replace) {
      for (const d of await ctx.db.query("legacyArchive").withIndex("by_source", (q) => q.eq("source", a.source)).take(1000)) {
        await ctx.db.delete(d._id);
      }
    }
    for (const row of a.rows) await ctx.db.insert("legacyArchive", { source: a.source, row });
    return a.rows.length;
  },
});

export const archiveStaged = internalAction({
  args: { expected: v.record(v.string(), v.string()) },
  returns: v.object({ archived: v.record(v.string(), v.number()), missing: v.array(v.string()) }),
  handler: async (ctx, a) => {
    const archived: Record<string, number> = {};
    const missing: string[] = [];
    for (const [source, sha] of Object.entries(a.expected)) {
      const storageId = await ctx.runQuery(internal.migrate.staging.findVerified, { table: source, sha256: sha });
      const blob = storageId ? await ctx.storage.get(storageId) : null;
      const text = blob ? await blob.text() : "";
      if (!blob || hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))) !== sha) {
        missing.push(source);
        continue;
      }
      const rows = text.split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l) as Row);
      archived[source] = await ctx.runMutation(internal.migrate.staging.archiveRows, { source, rows, replace: true });
    }
    return { archived, missing };
  },
});

/** Deletes every staged file and record (run after a successful import). */
export const clear = internalMutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const docs = await ctx.db.query("migrationStaging").take(500);
    for (const d of docs) {
      await ctx.storage.delete(d.storageId);
      await ctx.db.delete(d._id);
    }
    return docs.length;
  },
});
