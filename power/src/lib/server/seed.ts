import "server-only";
import type { Driver } from "./db";
import { hashPassword } from "./auth";
import { randomBytes } from "node:crypto";
// Bundled at build time (lookups + salted hashes only), so seeding needs no file system — required on Cloudflare Workers.
import clientCodes from "../../../db/seed/client-codes.json";

const nid = (p: string) => `${p}_${randomBytes(9).toString("base64url")}`;

export const DEMO_ACCOUNTS = [
  { email: "admin@power.local", password: "power-admin-demo", name: "POWER Admin", role: "admin" },
  { email: "pm@power.local", password: "power-pm-demo", name: "Project Manager", role: "pm" },
  { email: "editor@power.local", password: "power-editor-demo", name: "Editor", role: "editor" },
  { email: "client@power.local", password: "power-client-demo", name: "Demo Client", role: "client" },
] as const;

export const demoSeedEnabled = () =>
  process.env.POWER_SEED_DEMO === "true" || (process.env.NODE_ENV !== "production" && process.env.POWER_SEED_DEMO !== "false");

export async function seed(db: Driver) {
  // Real admin from environment (works in every environment).
  const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase();
  if (adminEmail && process.env.ADMIN_PASSWORD) {
    const exists = await db.query(`select 1 from users where email = $1`, [adminEmail]);
    if (!exists.length) {
      await db.query(`insert into users (id, email, name, password_hash, role) values ($1,$2,$3,$4,'admin')`, [
        nid("usr"),
        adminEmail,
        "Administrator",
        await hashPassword(process.env.ADMIN_PASSWORD),
      ]);
    }
  }

  await seedClientCodes(db);

  if (!demoSeedEnabled()) return;
  const any = await db.query(`select 1 from users where email = $1`, ["admin@power.local"]);
  if (any.length) return;

  const ids: Record<string, string> = {};
  for (const a of DEMO_ACCOUNTS) {
    ids[a.role] = nid("usr");
    await db.query(`insert into users (id, email, name, password_hash, role) values ($1,$2,$3,$4,$5)`, [
      ids[a.role],
      a.email,
      a.name,
      await hashPassword(a.password),
      a.role,
    ]);
  }

  // A clearly-labelled demo order + project for the demo client.
  const orderId = nid("ord");
  await db.query(
    `insert into orders (id, user_id, package_id, package_name, category, amount_egp, videos_included, name, email, brand,
       platform, content_type, has_footage, payment_status, payment_provider, payment_mode, agreement_status, agreement_provider,
       agreement_signer_name, agreement_signed_at)
     values ($1,$2,'long-growth','Growth','long',42199,8,'Demo Client','client@power.local','Demo Studio (sample data)',
       'YouTube','Educational videos',true,'demo_paid','demo','demo','demo_signed','demo','Demo Client', now())`,
    [orderId, ids.client],
  );
  const projectId = nid("prj");
  await db.query(
    `insert into projects (id, order_id, client_id, title, brief, videos_total, videos_used, assigned_editor_id)
     values ($1,$2,$3,'Demo Studio — Long-form Growth (sample)',
       'Sample brief: weekly educational videos, calm pacing, bold kinetic captions on key points.',8,2,$4)`,
    [projectId, orderId, ids.client, ids.editor],
  );
  const stages: [string, string, boolean][] = [
    ["Episode 01 — sample deliverable", "delivered", true],
    ["Episode 02 — sample deliverable", "quality_review", false],
  ];
  for (const [title, stage, released] of stages) {
    const did = nid("dlv");
    await db.query(
      `insert into deliverables (id, project_id, title, stage, released, simulated) values ($1,$2,$3,$4,$5,true)`,
      [did, projectId, title, stage, released],
    );
    for (const s of ["upload_received", "queued", "analyzing", "in_production", "quality_review", ...(released ? ["approved", "delivered"] : [])]) {
      await db.query(
        `insert into pipeline_events (id, project_id, deliverable_id, stage, message, actor, simulated) values ($1,$2,$3,$4,$5,'BOOST (simulated)',true)`,
        [nid("evt"), projectId, did, s, `Sample event: ${s.replace(/_/g, " ")}`],
      );
    }
  }
}

/** Loads db/seed/client-codes.json (lookup + salted hash only — never plaintext codes). */
async function seedClientCodes(db: Driver) {
  const rows = clientCodes as { label: string; lookup: string; secretHash: string }[];
  if (!rows.length) return;
  const have = await db.query<{ n: number }>(`select count(*)::int as n from client_codes`);
  if ((have[0]?.n ?? 0) >= rows.length) return;
  for (const r of rows) {
    await db.query(`insert into client_codes (lookup, label, secret_hash) values ($1,$2,$3) on conflict do nothing`, [r.lookup, r.label, r.secretHash]);
  }
}
