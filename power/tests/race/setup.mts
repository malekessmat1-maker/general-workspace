// Prepares the race-test database: migrations + code sheet, unlocks the 100 codes, and creates paid orders.
import { q } from "../../src/lib/server/db";
import { unlockCodeSheet, materializeCodes } from "../../src/lib/server/adminCode";
const [, , prefix, count] = process.argv;
await q("select 1");
const key = await unlockCodeSheet(process.env.ADMIN_CODE!);
if (!key) throw new Error("could not unlock code sheet");
await materializeCodes(key);
const plans = ["long-starter", "long-growth", "long-full", "short-starter", "short-growth", "short-full"];
for (let i = 0; i < Number(count); i++) {
  const pkg = plans[i % plans.length];
  const videos = { "long-starter": 4, "long-growth": 8, "long-full": 12, "short-starter": 15, "short-growth": 30, "short-full": 60 }[pkg]!;
  await q(
    `insert into orders (id, package_id, package_name, category, amount_egp, videos_included, payment_status, payment_provider, payment_mode, email)
     values ($1,$2,$2,$3,100,$4,'paid','kashier','live',$5) on conflict do nothing`,
    [`ord_${prefix}${String(i).padStart(3, "0")}`, pkg, pkg.startsWith("long") ? "long" : "short", videos, `buyer${prefix}${i}@example.com`],
  );
}
const free = await q<{ n: number }>(`select count(*)::int n from client_codes where order_id is null and project_id is null and package_id is null and code_plain is not null`);
console.log(`orders ${prefix}: ${count} paid · free sheet codes: ${free[0].n}`);
process.exit(0);
