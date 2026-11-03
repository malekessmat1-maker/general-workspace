#!/usr/bin/env node
// Loads a Supabase export into Convex (see docs/convex/MIGRATION.md, "Import").
//
//   CONVEX_URL=https://<deployment>.convex.cloud ERA_MIGRATION_TOKEN=<same value as on the deployment> \
//     node convex/migrate/run.script.mjs <export-dir> [--batch-bytes 900000] [--only public.projects,...]
//
// <export-dir> holds one JSONL file per table, named <schema>.<table>.jsonl, each line one row_to_json(t) row:
//   psql "$SUPABASE_DB_URL" -c "\copy (select row_to_json(t) from public.projects t) to 'export/public.projects.jsonl'"
// Missing files are skipped. Safe to run again: rows already imported are found by their old id and patched.
// (This file has two dots in its name, so Convex never deploys it.)
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { ConvexHttpClient } from "convex/browser";
import { anyApi } from "convex/server";

const ORDER = [
  "auth.users", "public.profiles", "private.admin_emails", "public.projects", "public.orders", "public.api_keys", "public.credit_ledger",
  "public.video_jobs", "private.video_job_links", "private.video_webhook_events", "private.auto_refill",
  "billing.controls", "billing.accounts", "billing.subscriptions", "billing.payments", "billing.periods", "billing.plan_changes", "billing.lots",
  "billing.operations", "billing.reservations", "billing.reservation_lots", "billing.usage_reports", "billing.ledger", "billing.shortfalls",
  "billing.incidents", "billing.provider_events", "billing.audit_log", "billing.drafts", "billing.payment_failures", "billing.notifications",
  "billing.provider_checks", "billing.provider_spend", "billing.kashier_checkouts", "billing.kashier_cards", "billing.kashier_renewals",
  "public.claude_settings", "public.claude_wallets", "public.claude_jobs", "public.epoch_jobs", "public.claude_credit_ledger", "public.claude_usage",
  "public.claude_spend_months", "public.claude_spend_days", "public.claude_byok_keys", "public.claude_renders", "public.epoch_runs",
  "public.epoch_webhook_events",
];
const SELF_REFERENCING = new Set(["public.video_jobs", "billing.operations", "public.claude_jobs"]);
// Sorting keeps parents before children and gives Convex the same order the rows had (ledger rows by id, others by time).
const SORT_KEY = (row) => [String(row.created_at ?? row.received_at ?? row.granted_at ?? row.reported_at ?? ""), typeof row.id === "number" ? String(row.id).padStart(20, "0") : String(row.id ?? "")];

function arg(name, fallback) {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : fallback;
}

export async function run({ dir, url, token, batchBytes = 900_000, only = null, log = console.log, client = new ConvexHttpClient(url) }) {
  const summary = {};
  for (const source of ORDER) {
    if (only && !only.includes(source)) continue;
    const file = join(dir, `${source}.jsonl`);
    if (!existsSync(file)) continue;
    const rows = readFileSync(file, "utf8").split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l));
    rows.sort((a, b) => {
      const [x1, x2] = SORT_KEY(a), [y1, y2] = SORT_KEY(b);
      return x1 < y1 ? -1 : x1 > y1 ? 1 : x2 < y2 ? -1 : x2 > y2 ? 1 : 0;
    });
    const passes = SELF_REFERENCING.has(source) ? 2 : 1;
    for (let pass = 1; pass <= passes; pass++) {
      let batch = [];
      let bytes = 0;
      const flush = async () => {
        if (!batch.length) return;
        const counts = await client.mutation(anyApi.migrate.import.importRowsWithToken, { source, rows: batch, token });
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
    log(`${source}: ${rows.length} rows`);
  }
  return summary;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = process.argv[2];
  const url = process.env.CONVEX_URL ?? process.env.NEXT_PUBLIC_CONVEX_URL;
  const token = process.env.ERA_MIGRATION_TOKEN;
  if (!dir || !url || !token) {
    console.error("usage: CONVEX_URL=… ERA_MIGRATION_TOKEN=… node convex/migrate/run.script.mjs <export-dir> [--batch-bytes N] [--only a,b]");
    process.exit(2);
  }
  const only = arg("--only", null)?.split(",") ?? null;
  run({ dir, url, token, batchBytes: Number(arg("--batch-bytes", 900_000)), only })
    .then((s) => console.log(JSON.stringify(s, null, 2)))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
