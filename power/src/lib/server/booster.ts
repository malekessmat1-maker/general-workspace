import "server-only";
import { sendPurchaseEmail } from "./accountEmails";
import { sendTikTokPurchase } from "./tiktokEvents";
import { randomBytes } from "node:crypto";
import { EventEmitter } from "node:events";
import { q, one, id } from "./db";
import { hashPassword, verifyPassword, ADMIN_CODE_USER_ID } from "./auth";
import { HttpError } from "./http";
import { notify } from "./notify";
import { onCloudflare } from "./runtime";
import { categoryLabel, featuresFor, formatPrice, getPackage, FEATURES, type FeatureKey } from "@/lib/catalog";
import { CUSTOM, isCaptionChoice, isEditLevelChoice, isMotionChoice, isYouTubeUrl } from "@/lib/styleOptions";

/* ------------------------------------------------------------------ */
/* Portal codes                                                        */
/* ------------------------------------------------------------------ */

// Crockford-style alphabet: no I, L, O, U, 0 or 1, so codes are easy to read aloud and type.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";

export function generatePortalCode() {
  const bytes = randomBytes(8);
  let s = "";
  for (let i = 0; i < 8; i++) s += ALPHABET[bytes[i] % ALPHABET.length];
  return `PWR-${s.slice(0, 4)}-${s.slice(4)}`;
}

/**
 * Accepts "pwr 7k3q x9md", "PWR-7K3Q-X9MD", "7K3QX9MD"… and returns the canonical form or null.
 * 8 characters = code issued at checkout; 12 characters = pre-issued code (4-char lookup + 8-char secret).
 */
export function normalizePortalCode(input: string) {
  const raw = input.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^PWR/, "");
  if ((raw.length !== 8 && raw.length !== 12) || [...raw].some((c) => !ALPHABET.includes(c))) return null;
  return raw.length === 8 ? `PWR-${raw.slice(0, 4)}-${raw.slice(4)}` : `PWR-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8)}`;
}

/** Backfills a code for projects created before BOOSTER existed. */
export async function ensurePortalCode(projectId: string) {
  const p = await one<{ portal_code: string | null }>(`select portal_code from projects where id = $1`, [projectId]);
  if (!p) return null;
  if (p.portal_code) return p.portal_code;
  for (let i = 0; i < 5; i++) {
    const code = generatePortalCode();
    try {
      await q(`update projects set portal_code = $2 where id = $1 and portal_code is null`, [projectId, code]);
      const again = await one<{ portal_code: string }>(`select portal_code from projects where id = $1`, [projectId]);
      if (again?.portal_code) return again.portal_code;
    } catch {
      /* unique collision — try another */
    }
  }
  throw new Error("Could not allocate a portal code");
}

/* ------------------------------------------------------------------ */
/* Code sheet: every new client gets the next free code                */
/* ------------------------------------------------------------------ */

function randomCodeChars(n: number) {
  const bytes = randomBytes(n);
  let s = "";
  for (let i = 0; i < n; i++) s += ALPHABET[bytes[i] % ALPHABET.length];
  return s;
}

/**
 * Gives a paid order its client code: the order's code if it already has one, else the next free code of the
 * sheet (lowest label, never activated or used), else a newly generated code with the next P-number. Concurrent
 * calls for the same order converge on one code (unique order_id).
 */
export async function claimClientCode(orderId: string, packageId: string): Promise<string> {
  const mine = async () => (await one<{ code_plain: string | null }>(`select code_plain from client_codes where order_id = $1`, [orderId]))?.code_plain ?? null;
  const have = await mine();
  if (have) return have;
  try {
    // Take the next free code from the sheet. The row lock (for update skip locked) makes simultaneous buyers take
    // different rows, and "order_id is null" on the update means a row that is already someone's is never taken again.
    // If another buyer grabbed the same row at the same instant, try the next free one.
    for (let tries = 0; tries < 8; tries++) {
      const claimed = await one<{ code_plain: string }>(
        `update client_codes set order_id = $1, package_id = $2, assigned_at = now()
         where order_id is null and project_id is null and lookup = (select lookup from client_codes
                         where order_id is null and project_id is null and package_id is null and claimed_at is null and code_plain is not null
                         order by length(label), label limit 1 for update skip locked)
         returning code_plain`,
        [orderId, packageId],
      );
      if (claimed?.code_plain) return claimed.code_plain;
      const already = await mine();
      if (already) return already;
      const free = await one(`select 1 from client_codes where order_id is null and project_id is null and package_id is null and claimed_at is null and code_plain is not null limit 1`);
      if (!free) break;
    }
    // Sheet used up: generate a new code with the next number. Buyers paying at the same moment can race for
    // the same number (the label is unique): the loser waits a moment and takes the next one.
    const secret = randomCodeChars(8);
    const secretHash = await hashPassword(secret);
    for (let attempt = 0; attempt < 40; attempt++) {
      if (attempt) await new Promise((r) => setTimeout(r, 15 + Math.random() * 60));
      const lookup = randomCodeChars(4);
      const code = `PWR-${lookup}-${secret.slice(0, 4)}-${secret.slice(4)}`;
      const n = await one<{ n: number }>(`select coalesce(max(nullif(regexp_replace(label, '\\D', '', 'g'), '')::int), 0)::int as n from client_codes where label like 'P%'`);
      const label = `P${String((n?.n ?? 0) + 1).padStart(3, "0")}`;
      try {
        await q(
          `insert into client_codes (lookup, label, secret_hash, package_id, assigned_at, order_id, code_plain) values ($1,$2,$3,$4,now(),$5,$6)`,
          [lookup, label, secretHash, packageId, orderId, code],
        );
        return code;
      } catch (e) {
        const again = await mine();
        if (again) return again;
        if (attempt === 39) throw e;
      }
    }
  } catch (e) {
    const again = await mine();
    if (again) return again;
    throw e;
  }
  throw new Error("Could not assign a client code");
}

/* ------------------------------------------------------------------ */
/* Provisioning: payment confirmed → client account + BOOSTER project  */
/* ------------------------------------------------------------------ */

/**
 * Idempotent. Safe to call from the payment webhook, the redirect callback and the
 * welcome page at the same time: ids are derived from the order id, so concurrent
 * calls converge on the same user and project.
 */
export async function provisionPaidOrder(orderId: string, opts: { portalCode?: string } = {}) {
  const order = await one<{ id: string; package_id: string; package_name: string; amount_egp: number; videos_included: number; payment_status: string; user_id: string | null }>(
    `select id, package_id, package_name, amount_egp, videos_included, payment_status, user_id from orders where id = $1`,
    [orderId],
  );
  if (!order) throw new HttpError(404, "Order not found");
  if (!["paid", "demo_paid", "offline"].includes(order.payment_status)) throw new HttpError(409, "Payment has not been confirmed yet");

  const existing = await one<{ id: string; portal_code: string | null; client_id: string }>(`select id, portal_code, client_id from projects where order_id = $1`, [order.id]);
  if (existing) return { projectId: existing.id, userId: existing.client_id, portalCode: existing.portal_code ?? (await ensurePortalCode(existing.id))! };

  const pkg = getPackage(order.package_id);
  const suffix = order.id.replace(/^ord_/, "");
  const userId = order.user_id ?? `usr_o${suffix}`;
  const projectId = `prj_o${suffix}`;
  const code = opts.portalCode ?? (await claimClientCode(order.id, order.package_id));

  if (!order.user_id) {
    // Code-based client account. The email is a non-routable placeholder; clients sign in with their portal code.
    await q(
      `insert into users (id, email, name, password_hash, role) values ($1,$2,$3,$4,'client') on conflict (id) do nothing`,
      [userId, `${userId.toLowerCase()}@clients.power.invalid`, `Client ${code}`, await hashPassword(randomBytes(24).toString("base64url"))],
    );
    await q(`update orders set user_id = $2, updated_at = now() where id = $1 and user_id is null`, [order.id, userId]);
  }
  const inserted = await q<{ id: string }>(
    `insert into projects (id, order_id, client_id, title, videos_total, publishing_status, portal_code)
     values ($1,$2,$3,$4,$5,$6,$7) on conflict do nothing returning id`,
    [
      projectId,
      order.id,
      userId,
      `${code} — ${pkg ? `${categoryLabel(pkg.category)} ${pkg.name}` : order.package_name}`,
      order.videos_included,
      pkg?.managedPosting ? "pending_setup" : "not_applicable",
      code,
    ],
  );
  const project = await one<{ id: string; portal_code: string; client_id: string }>(`select id, portal_code, client_id from projects where order_id = $1`, [order.id]);
  if (!project) throw new Error("Project provisioning failed");

  // The code sheet row now points at this client's portal (Admin → Client codes shows it as in use).
  await q(`update client_codes set project_id = $2, claimed_at = coalesce(claimed_at, now()) where order_id = $1 and project_id is null`, [order.id, project.id]);

  if (inserted.length) {
    await syncProgressNodes(project.id, order.package_id);
    await q(
      `insert into pipeline_events (id, project_id, stage, message, actor, simulated) values ($1,$2,'workspace_created',$3,'BOOSTER',false)`,
      [id("evt"), project.id, `Client portal ${project.portal_code} created. Waiting for the style test.`],
    );
    await notify(
      `💳 New order: ${pkg ? `${categoryLabel(pkg.category)} ${pkg.name}` : order.package_name} (${order.payment_status === "offline" ? "code issued by POWER" : formatPrice(order.amount_egp)}${order.payment_status === "demo_paid" ? ", demo payment" : ""}) — client portal ${project.portal_code}`,
      { kind: "order", projectId: project.id, path: `/portal/projects/${project.id}` },
    );
    // Welcome to BOOSTER: the client code + the invoice, to the email given at checkout.
    await sendPurchaseEmail(order.id, { code: project.portal_code, projectId: project.id });
    // Tell TikTok about the sale from the server (ads optimisation + rebate). No-op until the token is set.
    await sendTikTokPurchase(order.id);
  }
  return { projectId: project.id, userId: project.client_id, portalCode: project.portal_code };
}

/* ------------------------------------------------------------------ */
/* Progress nodes                                                      */
/* ------------------------------------------------------------------ */

const bus = ((globalThis as unknown as { __boosterBus?: EventEmitter }).__boosterBus ??= new EventEmitter());
bus.setMaxListeners(500);
// In-process push for the SSE stream. Not used on Cloudflare Workers: a request may not write to another request's
// stream there, so the stream's once-a-second database poll delivers every change instead.
export const onProjectChange = (projectId: string, fn: () => void) => {
  if (onCloudflare()) return () => {};
  bus.on(projectId, fn);
  return () => bus.off(projectId, fn);
};

async function bump(projectId: string) {
  await q(`update projects set progress_version = progress_version + 1 where id = $1`, [projectId]);
  bus.emit(projectId);
}

/** Makes sure exactly the package's features exist as nodes. Rows for features the package doesn't include are removed. */
export async function syncProgressNodes(projectId: string, packageId: string) {
  const keys = featuresFor(packageId);
  for (const k of keys) {
    await q(`insert into progress_nodes (project_id, node_key) values ($1,$2) on conflict do nothing`, [projectId, k]);
  }
  if (keys.length) await q(`delete from progress_nodes where project_id = $1 and not (node_key = any($2::text[]))`, [projectId, keys]);
  else await q(`delete from progress_nodes where project_id = $1`, [projectId]);
}

export interface ProgressNode {
  key: FeatureKey;
  label: string;
  color: string;
  connected: boolean;
  connectedAt: string | null;
}
export interface ProgressSnapshot {
  version: number;
  nodes: ProgressNode[];
  updates: { id: string; message: string; link: string | null; author: string | null; created_at: string }[];
}

export async function progressSnapshot(projectId: string): Promise<ProgressSnapshot> {
  const p = await one<{ progress_version: number; package_id: string }>(
    `select p.progress_version, o.package_id from projects p join orders o on o.id = p.order_id where p.id = $1`,
    [projectId],
  );
  if (!p) throw new HttpError(404, "Project not found");
  const allowed = featuresFor(p.package_id);
  const rows = await q<{ node_key: string; connected: boolean; connected_at: string | null }>(
    `select node_key, connected, connected_at from progress_nodes where project_id = $1`,
    [projectId],
  );
  const byKey = new Map(rows.map((r) => [r.node_key, r]));
  // Nodes are derived from the package — a stray DB row can never add a node the client didn't buy.
  const nodes = allowed.map((k) => ({
    key: k,
    label: FEATURES[k].label,
    color: FEATURES[k].color,
    connected: !!byKey.get(k)?.connected,
    connectedAt: byKey.get(k)?.connected_at ? String(byKey.get(k)!.connected_at) : null,
  }));
  const updates = await q<{ id: string; message: string; link: string | null; author: string | null; created_at: string }>(
    `select u.id, u.message, u.link, us.name as author, u.created_at from progress_updates u left join users us on us.id = u.author_id
     where u.project_id = $1 order by u.created_at desc limit 30`,
    [projectId],
  );
  return { version: p.progress_version, nodes, updates: updates.map((u) => ({ ...u, created_at: String(u.created_at) })) };
}

export async function setNodeConnected(projectId: string, packageId: string, key: string, connected: boolean, userId: string) {
  if (!featuresFor(packageId).includes(key as FeatureKey)) throw new HttpError(400, "That node isn't part of this client's package");
  await q(
    `insert into progress_nodes (project_id, node_key, connected, connected_at, connected_by) values ($1,$2,$3,$4,$5)
     on conflict (project_id, node_key) do update set connected = excluded.connected, connected_at = excluded.connected_at, connected_by = excluded.connected_by`,
    [projectId, key, connected, connected ? new Date().toISOString() : null, connected ? userId : null],
  );
  await bump(projectId);
}

export async function addProgressUpdate(projectId: string, message: string, userId: string, link: string | null = null) {
  await q(`insert into progress_updates (id, project_id, author_id, message, link) values ($1,$2,$3,$4,$5)`, [id("upd"), projectId, userId, message, link]);
  await bump(projectId);
}

export const touchProject = bump;

/* ------------------------------------------------------------------ */
/* Style test                                                          */
/* ------------------------------------------------------------------ */

export interface StyleTestRow {
  project_id: string;
  editing_level: string | null;
  captions: string | null;
  motion_graphics: string | null;
  animations: boolean | null;
  reference_mode: "images" | "links" | null;
  reference_links: string | null;
  sfx: boolean | null;
  custom_notes: string | null;
  completed_at: string | null;
}

export async function getStyleTest(projectId: string) {
  return one<StyleTestRow>(`select * from style_tests where project_id = $1`, [projectId]);
}

export async function styleTestComplete(projectId: string) {
  const s = await one<{ completed_at: string | null }>(`select completed_at from style_tests where project_id = $1`, [projectId]);
  return !!s?.completed_at;
}

export interface StyleTestInput {
  editingLevel: string;
  captions: string;
  motionGraphics: string;
  animations?: boolean | null;
  referenceMode: "images" | "links";
  referenceLinks: string[];
  sfx: boolean;
  customNotes?: { editing?: string; captions?: string; motion?: string; extra?: string };
}

export async function submitStyleTest(projectId: string, packageId: string, input: StyleTestInput) {
  if (!isEditLevelChoice(input.editingLevel)) throw new HttpError(400, "Pick an editing level (or Custom)");
  if (!isCaptionChoice(input.captions)) throw new HttpError(400, "Pick a caption style (or Custom)");
  if (!isMotionChoice(input.motionGraphics)) throw new HttpError(400, "Pick a motion graphics type (or Custom)");
  const hasAnimations = featuresFor(packageId).includes("animations");
  // Every client answers; on packages without 3D animation a "yes" means POWER sends a quote for it.
  if (typeof input.animations !== "boolean") throw new HttpError(400, "Tell us whether you want animations");
  if (typeof input.sfx !== "boolean") throw new HttpError(400, "Tell us whether you want sound effects");
  const notes = Object.fromEntries(Object.entries(input.customNotes ?? {}).map(([k, v]) => [k, (v ?? "").trim()]).filter(([, v]) => v)) as Record<string, string>;
  for (const [field, value, name] of [["editing", input.editingLevel, "editing level"], ["captions", input.captions, "captions"], ["motion", input.motionGraphics, "motion graphics"]] as const) {
    if (value === CUSTOM && (notes[field] ?? "").length < 10) throw new HttpError(400, `Describe the custom ${name} you want`);
  }

  const links = input.referenceLinks.map((l) => l.trim()).filter(Boolean);
  if (input.referenceMode === "links") {
    if (!links.length) throw new HttpError(400, "Add at least one YouTube link");
    const bad = links.find((l) => !isYouTubeUrl(l));
    if (bad) throw new HttpError(400, `That isn't a YouTube link: ${bad}`);
  } else {
    const imgs = await q(
      `select 1 from style_test_images where project_id = $1 and kind = 'reference'
       union all select 1 from assets where project_id = $1 and folder = 'Style test references' and status = 'ready' limit 1`,
      [projectId],
    );
    if (!imgs.length) throw new HttpError(400, "Upload at least one reference image");
  }

  await q(
    `insert into style_tests (project_id, captions, motion_graphics, animations, reference_mode, reference_links, editing_level, sfx, custom_notes, completed_at, updated_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,now(),now())
     on conflict (project_id) do update set editing_level = excluded.editing_level, captions = excluded.captions, motion_graphics = excluded.motion_graphics, animations = excluded.animations,
       reference_mode = excluded.reference_mode, reference_links = excluded.reference_links, sfx = excluded.sfx, custom_notes = excluded.custom_notes, completed_at = now(), updated_at = now()`,
    [projectId, input.captions, input.motionGraphics, input.animations, input.referenceMode, input.referenceMode === "links" ? links.join("\n") : null, input.editingLevel, input.sfx, Object.keys(notes).length ? JSON.stringify(notes) : null],
  );
  const code = await ensurePortalCode(projectId);
  await q(
    `insert into pipeline_events (id, project_id, stage, message, actor, simulated) values ($1,$2,'style_test','Style test completed — uploads unlocked.','BOOSTER',false)`,
    [id("evt"), projectId],
  );
  const extraAnim = !hasAnimations && input.animations ? " · wants 3D animation (not in package — send a quote)" : "";
  await notify(`🎨 Style test completed — client portal ${code}${input.editingLevel === CUSTOM || input.captions === CUSTOM || input.motionGraphics === CUSTOM ? " (picked Custom — follow up)" : ""}${extraAnim}`, {
    kind: "style_test",
    projectId,
    path: `/portal/projects/${projectId}`,
  });
  await bump(projectId);
}

/* Style test images (brand visuals and references), stored in the database so they work without file storage. */

export type StyleImageKind = "brand" | "reference";
export const STYLE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/svg+xml", "image/heic", "image/heif"];
export const STYLE_IMAGE_MAX_BYTES = 6 * 1024 * 1024;
export const STYLE_IMAGE_MAX_COUNT = 12;

export interface StyleImage {
  id: string;
  kind: StyleImageKind;
  filename: string;
  mime: string;
  size_bytes: number;
  created_at: string;
}

export function listStyleImages(projectId: string) {
  return q<StyleImage>(`select id, kind, filename, mime, size_bytes, created_at from style_test_images where project_id = $1 order by created_at`, [projectId]);
}

export async function addStyleImage(projectId: string, kind: StyleImageKind, file: { name: string; type: string; bytes: Uint8Array }) {
  if (!STYLE_IMAGE_TYPES.includes(file.type)) throw new HttpError(415, "Upload a JPG, PNG, WebP, GIF, SVG or HEIC image");
  if (!file.bytes.length) throw new HttpError(400, "That file is empty");
  if (file.bytes.length > STYLE_IMAGE_MAX_BYTES) throw new HttpError(413, "Images can be up to 6 MB each");
  const [{ n }] = await q<{ n: number }>(`select count(*)::int as n from style_test_images where project_id = $1 and kind = $2`, [projectId, kind]);
  if (n >= STYLE_IMAGE_MAX_COUNT) throw new HttpError(409, `You can add up to ${STYLE_IMAGE_MAX_COUNT} images here`);
  const imageId = id("img");
  const filename = file.name.replace(/[^\w.\- ()]+/g, "_").slice(-120) || "image";
  await q(`insert into style_test_images (id, project_id, kind, filename, mime, size_bytes, data) values ($1,$2,$3,$4,$5,$6,$7)`, [
    imageId,
    projectId,
    kind,
    filename,
    file.type,
    file.bytes.length,
    Buffer.from(file.bytes),
  ]);
  return imageId;
}

export async function getStyleImage(projectId: string, imageId: string) {
  return one<{ filename: string; mime: string; data: Uint8Array }>(`select filename, mime, data from style_test_images where id = $1 and project_id = $2`, [imageId, projectId]);
}

export async function deleteStyleImage(projectId: string, imageId: string) {
  await q(`delete from style_test_images where id = $1 and project_id = $2`, [imageId, projectId]);
}

export async function resetStyleTest(projectId: string) {
  await q(`update style_tests set completed_at = null, updated_at = now() where project_id = $1`, [projectId]);
  await bump(projectId);
}

/* ------------------------------------------------------------------ */
/* Code sign-in                                                        */
/* ------------------------------------------------------------------ */

export type CodeLoginResult = { ok: true; userId: string; projectId: string } | { ok: false; status: number; error: string };

/** Resolves a client portal code to the one project it opens. Never reveals whether other codes exist. */
export async function resolveClientCode(input: string): Promise<CodeLoginResult> {
  const code = normalizePortalCode(input);
  const invalid: CodeLoginResult = { ok: false, status: 401, error: "That code didn't match a client portal. Check it and try again." };
  if (!code) return invalid;

  const direct = await one<{ id: string; client_id: string }>(`select id, client_id from projects where portal_code = $1`, [code]);
  if (direct) return { ok: true, userId: direct.client_id, projectId: direct.id };

  const raw = code.replace(/^PWR-/, "").replace(/-/g, "");
  if (raw.length !== 12) return invalid;
  const row = await one<{ lookup: string; label: string; secret_hash: string; package_id: string | null; project_id: string | null }>(
    `select lookup, label, secret_hash, package_id, project_id from client_codes where lookup = $1`,
    [raw.slice(0, 4)],
  );
  if (!row || !(await verifyPassword(raw.slice(4), row.secret_hash))) return invalid;

  if (row.project_id) {
    const p = await one<{ id: string; client_id: string }>(`select id, client_id from projects where id = $1`, [row.project_id]);
    if (p) return { ok: true, userId: p.client_id, projectId: p.id };
  }
  const pkg = getPackage(row.package_id);
  if (!pkg) return { ok: false, status: 403, error: "This code hasn't been activated yet. POWER will activate it once your package is confirmed." };

  // First use of an activated pre-issued code: create its order + workspace.
  const orderId = `ord_c${row.lookup}`;
  await q(
    `insert into orders (id, package_id, package_name, category, amount_egp, videos_included, payment_status, payment_provider, payment_mode)
     values ($1,$2,$3,$4,$5,$6,'offline','manual','offline') on conflict (id) do nothing`,
    [orderId, pkg.id, pkg.name, pkg.category, pkg.price, pkg.videos],
  );
  const prov = await provisionPaidOrder(orderId, { portalCode: code });
  await q(`update client_codes set project_id = $2, claimed_at = coalesce(claimed_at, now()) where lookup = $1`, [row.lookup, prov.projectId]);
  return { ok: true, userId: prov.userId, projectId: prov.projectId };
}

/** Admin sign-in with the shared admin access code (ADMIN_ACCESS_CODE). */
export async function adminCodeUser() {
  const userId = ADMIN_CODE_USER_ID;
  await q(
    `insert into users (id, email, name, password_hash, role) values ($1,'admin-code@power.invalid','POWER Admin',$2,'admin') on conflict (id) do nothing`,
    [userId, await hashPassword(randomBytes(24).toString("base64url"))],
  );
  return userId;
}
