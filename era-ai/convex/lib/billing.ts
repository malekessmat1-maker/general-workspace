import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { lockWallet, moveCredits } from "./claude";
import { fail, left, nowIso, rowJson, userByRef, utcDay } from "./util";

/** The billing schema's internal functions (billing.* in 20261015120000_billing_ledger.sql) and the subscription trigger (20261020120000). */

type Ctx = QueryCtx | MutationCtx;
export type Unit = "generation" | "export";
export const UNITS: Unit[] = ["generation", "export"];
export const ACTIVE_STATES = ["reserved", "submitting", "submission_uncertain", "running", "stopping"] as const;
export const LIVE_SUB = ["trialing", "active", "past_due", "unpaid", "paused"];
const isActive = (s: string) => (ACTIVE_STATES as readonly string[]).includes(s);

// ── controls, accounts ─────────────────────────────────────────────────────
const DEFAULT_CONTROLS = { submissions_blocked: true, reason: "Billable submissions start blocked until an operator enables them.", updated_by: "migration" };

export async function controls(ctx: Ctx): Promise<Omit<Doc<"billing_controls">, "_id" | "_creationTime"> & { _id?: Id<"billing_controls"> }> {
  const c = await ctx.db.query("billing_controls").first();
  return c ?? { ...DEFAULT_CONTROLS, updated_at: nowIso() };
}
export async function controlsRow(ctx: MutationCtx): Promise<Doc<"billing_controls">> {
  const c = await ctx.db.query("billing_controls").first();
  if (c) return c;
  const id = await ctx.db.insert("billing_controls", { ...DEFAULT_CONTROLS, updated_at: nowIso() });
  return (await ctx.db.get(id))!;
}

export async function account(ctx: Ctx, userId: Id<"users">) {
  return ctx.db.query("billing_accounts").withIndex("by_user", (q) => q.eq("user_id", userId)).unique();
}
/** billing.lock_account: the customer's billing account, created on first use (every billing change reads it first). */
export async function lockAccount(ctx: MutationCtx, userRef: string | Id<"users"> | null | undefined): Promise<Doc<"billing_accounts">> {
  const u = await userByRef(ctx, userRef);
  if (!u) fail("unknown user", "P0002");
  const a = await account(ctx, u._id);
  if (a) return a;
  const now = nowIso();
  const id = await ctx.db.insert("billing_accounts", { user_id: u._id, frozen: false, frozen_reason: null, frozen_at: null, created_at: now, updated_at: now });
  return (await ctx.db.get(id))!;
}

export async function freeze(ctx: MutationCtx, userId: Id<"users">, reason: string) {
  const a = await account(ctx, userId);
  if (!a) return;
  await ctx.db.patch("billing_accounts", a._id, { frozen: true, frozen_reason: a.frozen_reason ?? left(reason, 500), frozen_at: a.frozen_at ?? nowIso(), updated_at: nowIso() });
}

export async function audit(ctx: MutationCtx, actor: string, action: string, target: string | null, reason: string, details: unknown) {
  await ctx.db.insert("billing_audit_log", { actor, action, target, reason: left(reason, 500)!, details: details ?? {}, created_at: nowIso(), legacy_id: null });
}

export async function blockSubmissions(ctx: MutationCtx, reason: string, actor: string) {
  const c = await controlsRow(ctx);
  await ctx.db.patch("billing_controls", c._id, { submissions_blocked: true, reason: left(reason, 500)!, updated_by: actor, updated_at: nowIso() });
  await audit(ctx, actor, "block_submissions", null, reason, {});
}

/** billing.raise_incident: once per dedupe key; returns its id. */
export async function raiseIncident(
  ctx: MutationCtx, kind: Doc<"billing_incidents">["kind"], severity: "warning" | "critical", userId: Id<"users"> | null, operationId: Id<"billing_operations"> | null,
  paymentId: Id<"billing_payments"> | null, blocks: boolean, details: unknown, dedupeKey: string | null,
): Promise<Id<"billing_incidents">> {
  if (dedupeKey !== null) {
    if (dedupeKey.length > 300) fail("dedupe key too long", "23514");
    const found = await ctx.db.query("billing_incidents").withIndex("by_dedupe_key", (q) => q.eq("dedupe_key", dedupeKey)).unique();
    if (found) return found._id;
  }
  return ctx.db.insert("billing_incidents", {
    kind, severity, user_id: userId, operation_id: operationId, payment_id: paymentId, blocks_account: blocks, details: details ?? {}, dedupe_key: dedupeKey,
    status: "open", resolved_by: null, resolved_reason: null, resolved_at: null, created_at: nowIso(), legacy_id: null,
  });
}

// ── lots and the ledger ────────────────────────────────────────────────────
export async function lotsOf(ctx: Ctx, userId: Id<"users">, unit: Unit) {
  return ctx.db.query("billing_lots").withIndex("by_user_unit_ord", (q) => q.eq("user_id", userId).eq("unit", unit)).take(10000);
}
export async function totals(ctx: Ctx, userId: Id<"users">, unit: Unit) {
  let remaining = 0;
  let reserved = 0;
  for (const l of await lotsOf(ctx, userId, unit)) {
    remaining += l.unspent;
    reserved += l.reserved;
  }
  return { remaining, reserved };
}
export async function openShortfall(ctx: Ctx, userId: Id<"users">, unit: Unit) {
  const rows = await ctx.db.query("billing_shortfalls").withIndex("by_user_status", (q) => q.eq("user_id", userId).eq("status", "open")).take(10000);
  return rows.filter((s) => s.unit === unit).reduce((s, x) => s + x.amount, 0);
}
export async function balanceJson(ctx: Ctx, userId: Id<"users">, unit: Unit) {
  const t = await totals(ctx, userId, unit);
  return { remaining: t.remaining, reserved: t.reserved, available: t.remaining - t.reserved, shortfall: await openShortfall(ctx, userId, unit) };
}

/** Applies a change to a lot and re-checks the table's CHECK constraints. */
export async function patchLot(ctx: MutationCtx, lotId: Id<"billing_lots">, change: (l: Doc<"billing_lots">) => Partial<Doc<"billing_lots">>) {
  const l = (await ctx.db.get(lotId))!;
  const next = { ...l, ...change(l) };
  for (const k of ["unspent", "reserved", "consumed", "expired", "revoked"] as const) if (next[k] < 0) fail(`lot ${k} would go negative`, "23514");
  if (next.amount !== next.unspent + next.consumed + next.expired + next.revoked) fail("lot amount must equal unspent + consumed + expired + revoked", "23514");
  if (next.reserved > next.unspent) fail("lot reserved must not exceed unspent", "23514");
  await ctx.db.patch("billing_lots", lotId, change(l));
  return next;
}

/** billing.log: one ledger row, written after the lot change it describes. */
export async function log(
  ctx: MutationCtx, userId: Id<"users">, unit: Unit, entry: Doc<"billing_ledger">["entry"], amount: number, reservedDelta: number,
  lotId: Id<"billing_lots"> | null, operationId: Id<"billing_operations"> | null, reservationId: Id<"billing_reservations"> | null, actor: string, reason: string,
) {
  const t = await totals(ctx, userId, unit);
  const lot = lotId ? await ctx.db.get(lotId) : null;
  const op = operationId ? await ctx.db.get(operationId) : null;
  await ctx.db.insert("billing_ledger", {
    user_id: userId, unit, entry, amount, reserved_delta: reservedDelta, remaining_after: t.remaining, reserved_after: t.reserved, lot_id: lotId,
    payment_id: lot?.payment_id ?? null, period_id: lot?.period_id ?? null, operation_id: operationId, reservation_id: reservationId,
    provider_job_id: op?.provider_job_id ?? null, project_ref: op?.project_ref ?? null, actor, reason: left(reason, 500)!, created_at: nowIso(), legacy_id: null,
  });
}

async function nextOrd(ctx: MutationCtx) {
  const last = await ctx.db.query("billing_lots").withIndex("by_ord").order("desc").first();
  return (last?.ord ?? 0) + 1;
}

export async function grantLot(
  ctx: MutationCtx, userId: Id<"users">, unit: Unit, kind: "plan" | "upgrade" | "adjustment", paymentId: Id<"billing_payments"> | null,
  periodId: Id<"billing_periods"> | null, amount: number, actor: string, reason: string,
) {
  if (amount <= 0) return null;
  if ((kind === "adjustment") !== (paymentId === null) || (kind === "adjustment") !== (periodId === null)) fail("an adjustment has no payment or period; other lots have both", "23514");
  const id = await ctx.db.insert("billing_lots", {
    ord: await nextOrd(ctx), user_id: userId, unit, kind, payment_id: paymentId, period_id: periodId, amount, unspent: amount, reserved: 0, consumed: 0,
    expired: 0, revoked: 0, revoked_at: null, granted_at: nowIso(), legacy_id: null,
  });
  await log(ctx, userId, unit, kind === "upgrade" ? "upgrade_grant" : kind === "adjustment" ? "adjust" : "grant", amount, 0, id, null, null, actor, reason);
  return id;
}

// ── reservations ───────────────────────────────────────────────────────────
async function patchReservationLot(ctx: MutationCtx, rl: Doc<"billing_reservation_lots">, change: Partial<Doc<"billing_reservation_lots">>) {
  const next = { ...rl, ...change };
  if (next.consumed + next.released > next.amount) fail("reservation lot over-closed", "23514");
  await ctx.db.patch("billing_reservation_lots", rl._id, change);
}
async function reservationLot(ctx: Ctx, resId: Id<"billing_reservations">, lotId: Id<"billing_lots">) {
  return (await ctx.db.query("billing_reservation_lots").withIndex("by_reservation_lot", (q) => q.eq("reservation_id", resId).eq("lot_id", lotId)).unique())!;
}

/** billing.consume_part: spends `amount` of a reservation from its lot (a lot whose payment was reversed records a shortfall). */
async function consumePart(ctx: MutationCtx, resId: Id<"billing_reservations">, lotId: Id<"billing_lots">, amount: number, opId: Id<"billing_operations">, actor: string) {
  if (amount <= 0) return;
  const lot = (await ctx.db.get(lotId))!;
  const rl = await reservationLot(ctx, resId, lotId);
  await patchReservationLot(ctx, rl, { consumed: rl.consumed + amount });
  await patchLot(ctx, lotId, (l) => ({ reserved: l.reserved - amount, unspent: l.unspent - amount, consumed: l.consumed + amount }));
  await log(ctx, lot.user_id, lot.unit, "consume", -amount, -amount, lotId, opId, resId, actor, "Settled actual usage against the reservation");
  if (lot.revoked_at !== null) {
    const pay = lot.payment_id ? await ctx.db.get(lot.payment_id) : null;
    await ctx.db.insert("billing_shortfalls", {
      user_id: lot.user_id, unit: lot.unit, amount, cause: pay?.status === "charged_back" ? "chargeback" : "refund", payment_id: lot.payment_id, operation_id: opId,
      status: "open", resolution: null, resolved_by: null, resolved_at: null, created_at: nowIso(), legacy_id: null,
    });
    await freeze(ctx, lot.user_id, "Credits from a reversed payment were spent; new paid work is frozen until this is resolved.");
    await raiseIncident(ctx, "shortfall", "critical", lot.user_id, opId, lot.payment_id, true,
      { unit: lot.unit, amount, note: "Usage settled against a lot whose payment was reversed" }, `shortfall:settle:${resId}:${lotId}`);
  }
}

/** billing.release_part: returns `amount` to its lot; revoked lots revoke it; earlier periods keep only the rollover headroom. */
async function releasePart(ctx: MutationCtx, resId: Id<"billing_reservations">, lotId: Id<"billing_lots">, amount: number, opId: Id<"billing_operations">, actor: string, reason: string) {
  if (amount <= 0) return;
  const lot = (await ctx.db.get(lotId))!;
  const rl = await reservationLot(ctx, resId, lotId);
  await patchReservationLot(ctx, rl, { released: rl.released + amount });
  await patchLot(ctx, lotId, (l) => ({ reserved: l.reserved - amount }));
  await log(ctx, lot.user_id, lot.unit, "release", 0, -amount, lotId, opId, resId, actor, reason);
  if (lot.revoked_at !== null) {
    await patchLot(ctx, lotId, (l) => ({ unspent: l.unspent - amount, revoked: l.revoked + amount }));
    await log(ctx, lot.user_id, lot.unit, "revoke", -amount, 0, lotId, opId, resId, actor, "Released from a reservation funded by a reversed payment");
    return;
  }
  if (lot.period_id === null) return; // operator adjustments are not subject to rollover
  const period = (await ctx.db.get(lot.period_id))!;
  const cur = (await ctx.db.query("billing_periods").withIndex("by_subscription_seq", (q) => q.eq("subscription_id", period.subscription_id)).order("desc").first())!;
  if (cur._id === period._id) return; // same period: returned in full
  const head = lot.unit === "generation" ? cur.gen_rollover_limit - cur.gen_carried_in - cur.gen_released_kept : cur.export_rollover_limit - cur.export_carried_in - cur.export_released_kept;
  const keep = Math.min(amount, Math.max(head, 0));
  const expire = amount - keep;
  if (keep > 0) {
    await ctx.db.patch("billing_periods", cur._id, lot.unit === "generation" ? { gen_released_kept: cur.gen_released_kept + keep } : { export_released_kept: cur.export_released_kept + keep });
  }
  if (expire > 0) {
    await patchLot(ctx, lotId, (l) => ({ unspent: l.unspent - expire, expired: l.expired + expire }));
    await log(ctx, lot.user_id, lot.unit, "expire", -expire, 0, lotId, opId, resId, actor, "Released after a renewal, above the rollover limit");
  }
}

/** billing.close_reservation: consumes `usage` (null = release everything) and releases the rest; returns usage above the reservation. */
export async function closeReservation(ctx: MutationCtx, resId: Id<"billing_reservations">, usage: number | null, opId: Id<"billing_operations">, actor: string, reason: string) {
  const res = (await ctx.db.get(resId))!;
  if (res.status !== "held") fail(`reservation ${resId} is already closed`);
  let toConsume = Math.min(usage ?? 0, res.amount);
  const parts = await ctx.db.query("billing_reservation_lots").withIndex("by_reservation_seq", (q) => q.eq("reservation_id", resId)).take(10000);
  for (const rl of parts) {
    const open = rl.amount - rl.consumed - rl.released;
    const take = Math.min(open, toConsume);
    if (take > 0) {
      await consumePart(ctx, resId, rl.lot_id, take, opId, actor);
      toConsume -= take;
    }
    if (open - take > 0) await releasePart(ctx, resId, rl.lot_id, open - take, opId, actor, reason);
  }
  const after = await ctx.db.query("billing_reservation_lots").withIndex("by_reservation_seq", (q) => q.eq("reservation_id", resId)).take(10000);
  const consumed = after.reduce((s, x) => s + x.consumed, 0);
  const released = after.reduce((s, x) => s + x.released, 0);
  if (consumed + released !== res.amount) fail("a closed reservation must account for its whole amount", "23514");
  await ctx.db.patch("billing_reservations", resId, { consumed, released, status: usage === null ? "released" : "settled", closed_at: nowIso() });
  return Math.max((usage ?? 0) - res.amount, 0);
}

export async function reservationsOf(ctx: Ctx, opId: Id<"billing_operations">) {
  return ctx.db.query("billing_reservations").withIndex("by_operation_unit", (q) => q.eq("operation_id", opId)).take(10);
}
async function reservation(ctx: Ctx, opId: Id<"billing_operations">, unit: Unit) {
  return ctx.db.query("billing_reservations").withIndex("by_operation_unit", (q) => q.eq("operation_id", opId).eq("unit", unit)).unique();
}

/** Takes `need` of `unit` from the customer's free lots, oldest first, into a reservation. */
async function reserveFromLots(ctx: MutationCtx, userId: Id<"users">, unit: Unit, resId: Id<"billing_reservations">, need: number, opId: Id<"billing_operations">, actor: string, reason: string) {
  let leftToTake = need;
  const existing = await ctx.db.query("billing_reservation_lots").withIndex("by_reservation_seq", (q) => q.eq("reservation_id", resId)).order("desc").first();
  let seq = existing?.seq ?? 0;
  for (const lot of await lotsOf(ctx, userId, unit)) {
    if (leftToTake === 0) break;
    if (lot.revoked_at !== null || lot.unspent - lot.reserved <= 0) continue;
    const take = Math.min(lot.unspent - lot.reserved, leftToTake);
    const rl = await ctx.db.query("billing_reservation_lots").withIndex("by_reservation_lot", (q) => q.eq("reservation_id", resId).eq("lot_id", lot._id)).unique();
    if (rl) await ctx.db.patch("billing_reservation_lots", rl._id, { amount: rl.amount + take });
    else await ctx.db.insert("billing_reservation_lots", { reservation_id: resId, lot_id: lot._id, seq: ++seq, amount: take, consumed: 0, released: 0 });
    await patchLot(ctx, lot._id, (l) => ({ reserved: l.reserved + take }));
    await log(ctx, userId, unit, "reserve", 0, take, lot._id, opId, resId, actor, reason);
    leftToTake -= take;
  }
  if (leftToTake > 0) fail(`could not reserve ${need} ${unit} (available changed)`);
}

export async function reserve(ctx: MutationCtx, opId: Id<"billing_operations">, userId: Id<"users">, unit: Unit, need: number, actor: string) {
  const resId = await ctx.db.insert("billing_reservations", { operation_id: opId, user_id: userId, unit, amount: need, consumed: 0, released: 0, status: "held", created_at: nowIso(), closed_at: null, legacy_id: null });
  await reserveFromLots(ctx, userId, unit, resId, need, opId, actor, "Reserved the enforceable maximum cost before submission");
}

/** billing.extend_reservation: adds `amount` to an operation's held reservation for one unit. */
export async function extendReservation(ctx: MutationCtx, opId: Id<"billing_operations">, userId: Id<"users">, unit: Unit, amount: number, actor: string) {
  if (amount <= 0) return;
  let res = await reservation(ctx, opId, unit);
  if (!res) {
    const id = await ctx.db.insert("billing_reservations", { operation_id: opId, user_id: userId, unit, amount, consumed: 0, released: 0, status: "held", created_at: nowIso(), closed_at: null, legacy_id: null });
    res = (await ctx.db.get(id))!;
  } else {
    if (res.status !== "held") fail(`reservation ${res._id} is closed`);
    await ctx.db.patch("billing_reservations", res._id, { amount: res.amount + amount });
  }
  await reserveFromLots(ctx, userId, unit, res._id, amount, opId, actor, "Set aside the provider's estimate plus the safety margin");
}

// ── operations ─────────────────────────────────────────────────────────────
export async function operationJson(ctx: Ctx, o: Doc<"billing_operations">) {
  const res = (await reservationsOf(ctx, o._id)).sort((x, y) => (x.unit < y.unit ? -1 : 1));
  return { ...rowJson(o), reservations: res.map((r) => ({ unit: r.unit, amount: r.amount, consumed: r.consumed, released: r.released, status: r.status })) };
}

/** billing.daily_committed: what a provider has committed today (UTC) across every customer. */
export async function dailyCommitted(ctx: Ctx, provider: string) {
  const rows = await ctx.db.query("billing_provider_spend").withIndex("by_provider_day", (q) => q.eq("provider", provider).eq("day", utcDay())).take(100000);
  return rows.reduce((s, r) => s + r.amount, 0);
}
export async function spendAdd(ctx: MutationCtx, opId: Id<"billing_operations">, amount: number, reason: "set_aside" | "estimate" | "overrun") {
  if (!(amount > 0)) return;
  const op = (await ctx.db.get(opId))!;
  if (op.cost_control !== "estimate_margin") return;
  await ctx.db.insert("billing_provider_spend", { provider: op.provider, operation_id: op._id, day: utcDay(), amount, reason, created_at: nowIso(), legacy_id: null });
}
/** billing.spend_return: gives back only what this job committed today. */
export async function spendReturn(ctx: MutationCtx, opId: Id<"billing_operations">, amount: number) {
  if (!(amount > 0)) return;
  const op = (await ctx.db.get(opId))!;
  if (op.cost_control !== "estimate_margin") return;
  const day = utcDay();
  const today = (await ctx.db.query("billing_provider_spend").withIndex("by_operation_day", (q) => q.eq("operation_id", op._id).eq("day", day)).take(1000)).reduce((s, r) => s + r.amount, 0);
  const back = Math.min(amount, today);
  if (back > 0) await ctx.db.insert("billing_provider_spend", { provider: op.provider, operation_id: op._id, day, amount: -back, reason: "returned", created_at: nowIso(), legacy_id: null });
}

async function opsOfProject(ctx: Ctx, ref: string) {
  return ctx.db.query("billing_operations").withIndex("by_project_created", (q) => q.eq("project_ref", ref)).take(10000);
}

/** billing.sync_project: a chat project's status follows its billing jobs. */
export async function syncProject(ctx: MutationCtx, ref: string | null) {
  if (ref === null) return;
  const ops = await opsOfProject(ctx, ref);
  const project = await ctx.db.query("projects").withIndex("by_ref", (q) => q.eq("ref", ref)).unique();
  if (!project) return;
  const consumed = async () => {
    let s = 0;
    for (const o of ops) for (const r of await reservationsOf(ctx, o._id)) if (r.unit === "generation") s += r.consumed;
    return s;
  };
  if (ops.some((o) => o.state === "settled" && o.terminal_status === "completed")) {
    await ctx.db.patch("projects", project._id, { status: "delivered", updated_at: nowIso(), credits: await consumed() });
  } else if (!ops.some((o) => o.state !== "settled" && o.state !== "released")) {
    await ctx.db.patch("projects", project._id, { status: "cancelled", updated_at: nowIso(), credits: await consumed() });
  }
}

/** billing.release_operation: releases everything an operation holds. */
export async function releaseOperation(ctx: MutationCtx, opId: Id<"billing_operations">, actor: string, reason: string) {
  const op = (await ctx.db.get(opId))!;
  const held = (await reservationsOf(ctx, opId)).filter((r) => r.status === "held").sort((x, y) => (x.unit < y.unit ? -1 : 1));
  for (const r of held) {
    await closeReservation(ctx, r._id, null, opId, actor, reason);
    // Never sent: nothing can have been spent at the provider.
    if (r.unit === "generation" && op.provider_job_id === null) await spendReturn(ctx, opId, r.amount);
  }
  if (op.waived && op.provider_job_id === null) await spendReturn(ctx, opId, op.max_generation);
  await ctx.db.patch("billing_operations", opId, { state: "released", detail: left(reason, 500), next_attempt_at: null, closed_at: nowIso(), updated_at: nowIso() });
  await syncProject(ctx, op.project_ref);
}

/** billing.stop_operation: returns the new state. */
export async function stopOperation(ctx: MutationCtx, opId: Id<"billing_operations">, reason: string, actor: string, code: Doc<"billing_operations">["stop_code"] = null): Promise<string> {
  const op = (await ctx.db.get(opId))!;
  const now = nowIso();
  if (op.state === "reserved") {
    await ctx.db.patch("billing_operations", opId, { stop_code: op.stop_code ?? code, stop_requested_at: op.stop_requested_at ?? now, stop_reason: op.stop_reason ?? left(reason, 300) });
    await releaseOperation(ctx, opId, actor, `Stopped before submission: ${reason}`);
    return "released";
  }
  if (op.state === "running") {
    await ctx.db.patch("billing_operations", opId, { state: "stopping", stop_requested_at: op.stop_requested_at ?? now, stop_reason: op.stop_reason ?? left(reason, 300), stop_code: op.stop_code ?? code, updated_at: now });
    return "stopping";
  }
  if (op.state === "submitting" || op.state === "submission_uncertain" || op.state === "stopping") {
    await ctx.db.patch("billing_operations", opId, { stop_requested_at: op.stop_requested_at ?? now, stop_reason: op.stop_reason ?? left(reason, 300), stop_code: op.stop_code ?? code, updated_at: now });
  }
  return op.state;
}

/** billing.usage_total: an operator's figure wins; cumulative reports count their highest, incremental ones are summed. */
export async function usageTotal(ctx: Ctx, opId: Id<"billing_operations">, unit: Unit) {
  const reports = await ctx.db.query("billing_usage_reports").withIndex("by_operation_unit_reported", (q) => q.eq("operation_id", opId).eq("unit", unit)).take(10000);
  const operator = reports.filter((r) => r.source === "operator");
  if (operator.length) {
    const last = operator.reduce((a, b) => (b.reported_at > a.reported_at || (b.reported_at === a.reported_at && b._creationTime > a._creationTime) ? b : a));
    return { total: last.quantity as number | null, final: true, conflict: false, reports: 1 };
  }
  if (!reports.length) return { total: null as number | null, final: false, conflict: false, reports: 0 };
  const modes = new Set(reports.map((r) => r.mode));
  const cumulative = [...modes].sort()[0] === "cumulative";
  const total = cumulative ? Math.max(...reports.map((r) => r.quantity)) : reports.reduce((s, r) => s + r.quantity, 0);
  return { total: total as number | null, final: reports.some((r) => r.final), conflict: modes.size > 1, reports: reports.length };
}

const overlaps = (o: Doc<"billing_operations">, from: string, to: string) =>
  o.submitted_at !== null && o.submitted_at < to && (o.terminal_at ?? o.closed_at ?? "￿") > from;

async function providerOps(ctx: Ctx, provider: string) {
  return ctx.db.query("billing_operations").withIndex("by_provider_submitted", (q) => q.eq("provider", provider).gt("submitted_at", "")).take(100000);
}

async function generationConsumed(ctx: Ctx, opId: Id<"billing_operations">) {
  const op = await ctx.db.get(opId);
  if (op?.waived) return Math.max(((await usageTotal(ctx, opId, "generation")).total ?? 0) - op.overrun_generation, 0);
  return (await reservationsOf(ctx, opId)).filter((r) => r.unit === "generation").reduce((s, r) => s + r.consumed, 0);
}

async function insertCheck(ctx: MutationCtx, op: Doc<"billing_operations">, kind: "job" | "gap", expected: number, observed: number, details: unknown) {
  if (await ctx.db.query("billing_provider_checks").withIndex("by_operation_kind", (q) => q.eq("operation_id", op._id).eq("kind", kind)).unique()) return;
  await ctx.db.insert("billing_provider_checks", { provider: op.provider, operation_id: op._id, kind, expected, observed, difference: observed - expected, details, created_at: nowIso(), legacy_id: null });
}

/** billing.check_job_balance: a job that ran alone should move the provider's balance by exactly the cost it reported. */
export async function checkJobBalance(ctx: MutationCtx, opId: Id<"billing_operations">) {
  const op = (await ctx.db.get(opId))!;
  if (op.terminal_status !== "completed" || op.provider_balance_before === null || op.provider_balance_after === null || op.submitted_at === null || op.terminal_at === null) return;
  if ((await providerOps(ctx, op.provider)).some((o) => o._id !== op._id && overlaps(o, op.submitted_at!, op.terminal_at!))) return;
  const used = (await generationConsumed(ctx, op._id)) + op.overrun_generation;
  const observed = op.provider_balance_before - op.provider_balance_after;
  await insertCheck(ctx, op, "job", used, observed, { before: op.provider_balance_before, after: op.provider_balance_after });
  if (observed !== used) {
    await raiseIncident(ctx, "provider_usage_mismatch", "warning", op.user_id, op._id, null, false, {
      before: op.provider_balance_before, after: op.provider_balance_after, reported_cost: used,
      note: "The provider's balance moved by a different amount than the cost it reported for this job. Nothing was charged for the difference; check the provider's records.",
    }, `balance_check:job:${op._id}`);
  }
}

/** billing.true_up: after the provider accepts an estimate_margin job, raises its set-aside to the estimate plus the margin. */
export async function trueUp(
  ctx: MutationCtx, opId: Id<"billing_operations">, maxGen: number | null, maxExp: number | null, estimate: unknown, balanceBefore: number | null, dailyLimit: number | null, actor: string,
): Promise<Record<string, unknown>> {
  if (maxGen === null || maxExp === null || maxGen < 0 || maxExp < 0) fail("invalid set-aside amount", "22023");
  let op = await ctx.db.get(opId);
  if (!op) return { ok: false, code: "not_found" };
  await lockAccount(ctx, op.user_id);
  if (op.cost_control !== "estimate_margin") fail("not a capped-risk job", "22023");
  if (op.provider_estimate !== null) return { ok: true, duplicate: true, operation: await operationJson(ctx, op) };
  if (op.state !== "running" && op.state !== "stopping") return { ok: false, code: "invalid_state", state: op.state };
  const est = typeof estimate === "object" && estimate !== null && !Array.isArray(estimate) ? estimate : {};
  await ctx.db.patch("billing_operations", op._id, { provider_estimate: { ...est, required_generation: maxGen, required_export: maxExp }, provider_balance_before: balanceBefore, updated_at: nowIso() });
  op = (await ctx.db.get(op._id))!;

  // Gap cross-check since the last job of this provider that ran alone.
  if (balanceBefore !== null && op.submitted_at !== null) {
    const all = await providerOps(ctx, op.provider);
    const finished = (await ctx.db.query("billing_operations").withIndex("by_provider_terminal", (q) => q.eq("provider", op!.provider).lte("terminal_at", op!.submitted_at!)).order("desc").take(50))
      .filter((o) => o._id !== op!._id && o.provider_balance_after !== null && o.terminal_at !== null);
    const prev = finished[0];
    if (prev) {
      const busy = all.some((o) => o._id !== op!._id && o._id !== prev._id && o.submitted_at !== null
        && (overlaps(o, prev.terminal_at!, prev.terminal_at!) || overlaps(o, op!.submitted_at!, op!.submitted_at!)
          || (o.submitted_at >= prev.terminal_at! && o.submitted_at < op!.submitted_at! && o.state !== "settled" && o.state !== "released")));
      if (!busy) {
        let between = 0;
        for (const o of all) {
          if (o.submitted_at! >= prev.terminal_at! && o.submitted_at! < op.submitted_at) between += (await generationConsumed(ctx, o._id)) + o.overrun_generation;
        }
        const observed = prev.provider_balance_after! - balanceBefore;
        await insertCheck(ctx, op, "gap", between, observed, { previous_operation: prev._id, previous_after: prev.provider_balance_after, before: balanceBefore });
        if (observed > between) {
          await raiseIncident(ctx, "provider_usage_mismatch", "warning", op.user_id, op._id, null, false, {
            previous_after: prev.provider_balance_after, before: balanceBefore, recorded_between: between,
            note: "The provider's balance dropped between jobs by more than Era recorded (failed or canceled jobs it doesn't report, or use outside Era).",
          }, `balance_check:gap:${op._id}`);
        }
      }
    }
  }

  // A stop was requested while it was being sent: nothing more is set aside; the caller cancels it.
  if (op.state === "stopping") return { ok: false, code: "stopping", state: op.state, cancel: true };
  const curGen = op.waived ? op.max_generation : ((await reservation(ctx, op._id, "generation"))?.amount ?? 0);
  const curExp = op.waived ? op.max_export : ((await reservation(ctx, op._id, "export"))?.amount ?? 0);
  const addGen = Math.max(maxGen - curGen, 0);
  const addExp = Math.max(maxExp - curExp, 0);
  const g = await totals(ctx, op.user_id, "generation");
  const e = await totals(ctx, op.user_id, "export");
  if (!op.waived && (g.remaining - g.reserved < addGen || e.remaining - e.reserved < addExp)) {
    const unit = g.remaining - g.reserved < addGen ? "generation" : "export";
    const state = await stopOperation(ctx, op._id, "Not enough credits for the estimate plus the safety margin", actor, "out_of_credits");
    return {
      ok: false, code: "out_of_credits", unit, state, cancel: state === "stopping",
      generation: { available: g.remaining - g.reserved + curGen, required: Math.max(maxGen, curGen) },
      export: { available: e.remaining - e.reserved + curExp, required: Math.max(maxExp, curExp) },
    };
  }
  if (dailyLimit !== null) {
    await controlsRow(ctx); // the global serialisation point for the daily limit
    if ((await dailyCommitted(ctx, op.provider)) + addGen > dailyLimit) {
      const state = await stopOperation(ctx, op._id, "The daily spending limit would be passed", actor, "daily_limit");
      return { ok: false, code: "daily_limit", state, cancel: state === "stopping", limit: dailyLimit, committed: await dailyCommitted(ctx, op.provider) };
    }
  }
  if (!op.waived) {
    await extendReservation(ctx, op._id, op.user_id, "generation", addGen, actor);
    await extendReservation(ctx, op._id, op.user_id, "export", addExp, actor);
  }
  await spendAdd(ctx, op._id, addGen, "estimate");
  await ctx.db.patch("billing_operations", op._id, { max_generation: Math.max(op.max_generation, maxGen), max_export: Math.max(op.max_export, maxExp), updated_at: nowIso() });
  op = (await ctx.db.get(op._id))!;
  return { ok: true, duplicate: false, added: { generation: addGen, export: addExp }, operation: await operationJson(ctx, op) };
}

/** billing.rollover: carries unreserved unused credits up to the limit and expires the rest, oldest lots first. */
export async function rollover(ctx: MutationCtx, subscriptionId: Id<"billing_subscriptions">, unit: Unit, limit: number, actor: string) {
  const periods = await ctx.db.query("billing_periods").withIndex("by_subscription_seq", (q) => q.eq("subscription_id", subscriptionId)).take(10000);
  const lots: Doc<"billing_lots">[] = [];
  for (const p of periods) lots.push(...(await ctx.db.query("billing_lots").withIndex("by_period", (q) => q.eq("period_id", p._id)).take(10000)));
  const live = lots.filter((l) => l.unit === unit && l.revoked_at === null).sort((a, b) => a.ord - b.ord);
  const free = live.reduce((s, l) => s + (l.unspent - l.reserved), 0);
  const carried = Math.min(free, limit);
  const expired = free - carried;
  let leftToExpire = expired;
  for (const lot of live) {
    if (leftToExpire === 0) break;
    if (lot.unspent - lot.reserved <= 0) continue;
    const take = Math.min(lot.unspent - lot.reserved, leftToExpire);
    await patchLot(ctx, lot._id, (l) => ({ unspent: l.unspent - take, expired: l.expired + take }));
    await log(ctx, lot.user_id, unit, "expire", -take, 0, lot._id, null, null, actor, "Renewal: unused credits above the rollover limit expire");
    leftToExpire -= take;
  }
  return { carried, expired };
}

// ── subscriptions (and the claude.follow_subscription trigger) ─────────────

/** Every insert or update of billing_subscriptions goes through here, so the trigger's effects happen in the same transaction. */
export async function writeSubscription(
  ctx: MutationCtx, existing: Doc<"billing_subscriptions"> | null, fields: Partial<Omit<Doc<"billing_subscriptions">, "_id" | "_creationTime">>,
): Promise<Doc<"billing_subscriptions">> {
  let id: Id<"billing_subscriptions">;
  if (existing) {
    await ctx.db.patch("billing_subscriptions", existing._id, fields);
    id = existing._id;
  } else {
    id = await ctx.db.insert("billing_subscriptions", fields as Omit<Doc<"billing_subscriptions">, "_id" | "_creationTime">);
  }
  const next = (await ctx.db.get(id))!;
  if (!/^[a-z0-9_-]{2,40}$/.test(next.provider)) fail("invalid provider", "23514");
  await followSubscription(ctx, next, existing);
  return next;
}

const CUS = /^cus_[A-Za-z0-9]{1,100}$/;
const SUB = /^sub_[A-Za-z0-9]{1,100}$/;

async function followSubscription(ctx: MutationCtx, s: Doc<"billing_subscriptions">, old: Doc<"billing_subscriptions"> | null) {
  if (s.provider === "stripe") {
    const p = await ctx.db.get(s.user_id);
    if (p && (p.stripe_subscription_id == null || p.stripe_subscription_id === s.provider_subscription_id || LIVE_SUB.includes(s.status))) {
      await ctx.db.patch("users", p._id, {
        stripe_customer_id: (s.customer_ref && CUS.test(s.customer_ref) ? s.customer_ref : null) ?? p.stripe_customer_id ?? null,
        stripe_subscription_id: SUB.test(s.provider_subscription_id) ? s.provider_subscription_id : (p.stripe_subscription_id ?? null),
      });
    }
  }
  const ended = (x: string) => x === "canceled" || x === "expired";
  if (ended(s.status) && (old === null || !ended(old.status))) {
    const others = await ctx.db.query("billing_subscriptions").withIndex("by_user_updated", (q) => q.eq("user_id", s.user_id)).take(1000);
    if (others.some((o) => o._id !== s._id && LIVE_SUB.includes(o.status))) return;
    const w = await ctx.db.query("claude_wallets").withIndex("by_user", (q) => q.eq("user_id", s.user_id)).unique();
    const ref = `ended:${s.provider}:${s.provider_subscription_id}`;
    if (w && w.plan_tenths > 0 && !(await ctx.db.query("claude_credit_ledger").withIndex("by_payment_entry", (q) => q.eq("payment_ref", ref).eq("entry", "expire")).first())) {
      await lockWallet(ctx, s.user_id);
      await moveCredits(ctx, s.user_id, "expire", -w.plan_tenths, { plan: s.plan_id as Doc<"claude_credit_ledger">["plan"], payment_ref: ref },
        "system:subscription-ended", "the plan ended; unused plan credits expire");
    }
  }
}

export const isActiveState = isActive;
