import { v } from "convex/values";
import type { Doc } from "../_generated/dataModel";
import { internalMutation, internalQuery } from "../_generated/server";
import { fail, nowIso } from "../lib/util";

/**
 * The public status page (/status). The Next.js server runs the real health checks (Era Box, Epoch's planner and voice,
 * storage) and records them here through the gateway, at most once a minute per service; a Convex cron asks it to every
 * 5 minutes (convex/statusProbe.ts). A service that fails two checks in a row opens an incident; the incident closes on
 * the next operational check. Checks older than 3 days are pruned; incidents are kept as the page's history.
 */

const SERVICES = ["render", "voice", "planning", "uploads"] as const;
const STATES = ["operational", "degraded", "down"] as const;
type State = (typeof STATES)[number];
const MIN_GAP_MS = 55_000;
const KEEP_CHECKS_MS = 3 * 24 * 3600_000;

const check = v.object({ service: v.string(), state: v.string(), latency_ms: v.union(v.number(), v.null()), detail: v.union(v.string(), v.null()) });

/** Records a round of checks. Returns incidents that just opened (for the server to alert on) and ones that closed. */
export const server_status_record = internalMutation({
  args: { p_checks: v.array(check) },
  handler: async (ctx, a) => {
    if (a.p_checks.length > SERVICES.length) fail("too many checks", "22023");
    const now = nowIso();
    const opened: { service: string; state: string; summary: string }[] = [];
    const closed: string[] = [];
    let recorded = 0;
    for (const c of a.p_checks) {
      if (!(SERVICES as readonly string[]).includes(c.service) || !(STATES as readonly string[]).includes(c.state)) fail("invalid check", "22023");
      const last = await ctx.db.query("status_checks").withIndex("by_service_checked", (q) => q.eq("service", c.service)).order("desc").first();
      if (last && Date.parse(last.checked_at) + MIN_GAP_MS > Date.now()) continue;
      // One slow or failed check (a cold start, a blip) isn't an incident: it takes two in a row.
      const confirmed = last !== null && last.state !== "operational";
      const detail = c.detail ? c.detail.slice(0, 200) : null;
      await ctx.db.insert("status_checks", { service: c.service, state: c.state as State, latency_ms: c.latency_ms, detail, checked_at: now });
      recorded++;
      const open = (await ctx.db.query("status_incidents").withIndex("by_service_started", (q) => q.eq("service", c.service)).order("desc").first()) ?? null;
      const isOpen = open && open.resolved_at === null;
      if (c.state === "operational") {
        if (isOpen) {
          await ctx.db.patch(open!._id, { resolved_at: now });
          closed.push(c.service);
        }
      } else if (!isOpen && confirmed) {
        const summary = detail ?? (c.state === "down" ? "Not responding" : "Slower or less reliable than usual");
        await ctx.db.insert("status_incidents", { service: c.service, state: c.state as "degraded" | "down", summary, started_at: now, resolved_at: null, alerted: true });
        opened.push({ service: c.service, state: c.state, summary });
      } else if (isOpen && c.state === "down" && open!.state === "degraded") {
        await ctx.db.patch(open!._id, { state: "down" });
      }
    }
    const old = new Date(Date.now() - KEEP_CHECKS_MS).toISOString();
    for (const x of await ctx.db.query("status_checks").withIndex("by_checked", (q) => q.lt("checked_at", old)).take(200)) await ctx.db.delete(x._id);
    return { recorded, opened, closed };
  },
});

/** The latest state of each service and the incident history (last 90 days). */
export const server_status_get = internalQuery({
  args: {},
  handler: async (ctx) => {
    const services = [];
    for (const s of SERVICES) {
      const last = await ctx.db.query("status_checks").withIndex("by_service_checked", (q) => q.eq("service", s)).order("desc").first();
      services.push({ service: s, state: last?.state ?? null, latency_ms: last?.latency_ms ?? null, checked_at: last?.checked_at ?? null });
    }
    const since = new Date(Date.now() - 90 * 24 * 3600_000).toISOString();
    const incidents: Doc<"status_incidents">[] = await ctx.db.query("status_incidents").withIndex("by_started", (q) => q.gte("started_at", since)).order("desc").take(500);
    return {
      services,
      incidents: incidents.map((i) => ({ service: i.service, state: i.state, summary: i.summary, started_at: i.started_at, resolved_at: i.resolved_at })),
    };
  },
});

/** Removes incidents opened in a time range (for clearing false alarms by hand: `npx convex run rpc/status:dropIncidents`). */
export const dropIncidents = internalMutation({
  args: { from: v.string(), to: v.string() },
  handler: async (ctx, a) => {
    const rows = await ctx.db.query("status_incidents").withIndex("by_started", (q) => q.gte("started_at", a.from).lte("started_at", a.to)).take(100);
    for (const r of rows) await ctx.db.delete(r._id);
    return rows.length;
  },
});
