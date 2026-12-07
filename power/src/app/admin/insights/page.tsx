import Link from "next/link";
import { q, one } from "@/lib/server/db";
import { requireStaffPage } from "@/lib/server/staff";
import { formatPrice } from "@/lib/catalog";
import { Panel, Empty } from "@/components/portal/ui";
import { PageHead } from "@/components/admin/Table";
import { AutoRefresh } from "@/components/admin/AutoRefresh";

export const metadata = { title: "Insights", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/*
 * Private live insights (admins only): who is on the site right now, where they came from,
 * what they look at, what they click, how long they stay and how far they scroll.
 * Data: insight_events (written by /api/track from components/SiteTracker). Times follow Cairo.
 */

const TZ = "Africa/Cairo";
const RANGES = {
  live: { label: "Last 30 min", since: `now() - interval '30 minutes'`, unit: "minute" },
  today: { label: "Today", since: `(date_trunc('day', now() at time zone '${TZ}') at time zone '${TZ}')`, unit: "hour" },
  "24h": { label: "24 hours", since: `now() - interval '24 hours'`, unit: "hour" },
  "7d": { label: "7 days", since: `now() - interval '7 days'`, unit: "day" },
  "30d": { label: "30 days", since: `now() - interval '30 days'`, unit: "day" },
  all: { label: "Since tracking began", since: `now()`, unit: "auto" },
} as const;
type RangeKey = keyof typeof RANGES;

const num = (n: number) => new Intl.NumberFormat("en-US").format(Math.round(n));
const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)}%` : "—");
function dur(ms: number) {
  if (!ms || ms < 1000) return ms ? "<1s" : "0s";
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${String(s % 60).padStart(2, "0")}s`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
}
const time = (d: Date | string, withDate = false) =>
  new Date(d).toLocaleString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", ...(withDate ? { day: "numeric", month: "short" } : {}) });
function ago(d: Date | string) {
  const s = Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

let regionNames: Intl.DisplayNames | null = null;
function country(code: string | null) {
  if (!code) return "Unknown";
  const flag = /^[A-Z]{2}$/.test(code) ? String.fromCodePoint(...[...code].map((c) => 0x1f1a5 + c.charCodeAt(0))) : "";
  try {
    regionNames ??= new Intl.DisplayNames(["en"], { type: "region" });
    return `${flag} ${regionNames.of(code) ?? code}`.trim();
  } catch {
    return `${flag} ${code}`.trim();
  }
}

const PAGE_NAMES: Record<string, string> = {
  "/": "Home",
  "/try": "Try us out",
  "/business": "For businesses",
  "/free-video": "Apply for a free video",
  "/login": "Log in / Sign up",
  "/privacy": "Privacy Policy",
  "/terms": "Terms",
  "/refund-policy": "Refund Policy",
};
const pageName = (p: string) => PAGE_NAMES[p] ?? (p.startsWith("/checkout/") ? `Checkout · ${p.slice(10)}` : p.startsWith("/services/") ? `Service · ${p.slice(10).replace(/-/g, " ")}` : p);

/** Where a visit came from, in plain words. */
function source(s: { referrer: string | null; utm: string | null; browser: string | null }) {
  const u = s.utm?.toLowerCase();
  if (u) {
    if (u.includes("tiktok")) return u.includes("ads") ? "TikTok Ads" : "TikTok";
    if (u.includes("insta") || u === "ig") return "Instagram";
    if (u.includes("google")) return u.includes("ads") ? "Google Ads" : "Google";
    if (u.includes("facebook") || u === "fb") return "Facebook";
    if (u.includes("youtube") || u === "yt") return "YouTube";
    if (u.includes("mail") || u.includes("outreach") || u.includes("newsletter")) return "Email";
    return u.charAt(0).toUpperCase() + u.slice(1);
  }
  const r = s.referrer?.toLowerCase();
  if (r) {
    if (r.startsWith("mail.") || r.includes("outlook") || r.includes("mail.yahoo")) return "Email";
    if (/(^|\.)google\./.test(r)) return "Google Search";
    if (r.includes("bing.")) return "Bing";
    if (r.includes("duckduckgo")) return "DuckDuckGo";
    if (r.includes("yahoo")) return "Yahoo";
    if (r.includes("tiktok")) return "TikTok";
    if (r.includes("instagram")) return "Instagram";
    if (r.includes("facebook") || r === "fb.com" || r === "m.me") return "Facebook";
    if (r.includes("youtube") || r === "youtu.be") return "YouTube";
    if (r === "t.co" || r.includes("twitter") || r === "x.com") return "X / Twitter";
    if (r.includes("linkedin") || r === "lnkd.in") return "LinkedIn";
    if (r.includes("chatgpt") || r.includes("openai") || r.includes("perplexity") || r.includes("claude.ai") || r.includes("gemini")) return "AI assistant";
    return r;
  }
  if (s.browser?.endsWith(" app")) return `${s.browser.replace(" app", "")} (in-app)`;
  return "Direct / link / email app";
}

type SessionRow = {
  session: string; visitor: string; started: string; ended: string; views: number; clicks: number; dwell: number;
  referrer: string | null; utm: string | null; campaign: string | null; landing: string | null; exit_page: string | null;
  country: string | null; city: string | null; device: string | null; browser: string | null; os: string | null;
  is_new: boolean; interest: boolean; checkout: boolean; free_video: boolean;
};

function tally<T>(rows: T[], key: (r: T) => string, visitorOf?: (r: T) => string) {
  const m = new Map<string, { n: number; v: Set<string> }>();
  for (const r of rows) {
    const k = key(r);
    const e = m.get(k) ?? { n: 0, v: new Set() };
    e.n++;
    if (visitorOf) e.v.add(visitorOf(r));
    m.set(k, e);
  }
  return [...m.entries()].map(([k, e]) => ({ key: k, n: e.n, visitors: e.v.size })).sort((a, b) => b.n - a.n);
}

function Bars({ rows, total, unit = "visits" }: { rows: { key: string; n: number; sub?: string }[]; total: number; unit?: string }) {
  if (!rows.length) return <Empty>No data yet.</Empty>;
  const max = Math.max(...rows.map((r) => r.n), 1);
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.key}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
            <span className="truncate font-medium text-ink" title={r.key}>{r.key}</span>
            <span className="shrink-0 font-mono text-[12px] text-stone">
              {num(r.n)} {unit} · {pct(r.n, total)}
              {r.sub ? ` · ${r.sub}` : ""}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-mist">
            <div className="h-full rounded-full bg-gradient-to-r from-burgundy to-crimson" style={{ width: `${Math.max(2, (r.n / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Kpi({ label, value, hint }: { label: string; value: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="rounded-[20px] bg-white p-4 hairline">
      <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-stone">{label}</p>
      <p className="mt-1.5 text-[26px] font-semibold tracking-[-0.04em] text-ink">{value}</p>
      {hint && <p className="mt-0.5 text-[12px] text-stone">{hint}</p>}
    </div>
  );
}

export default async function InsightsPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  await requireStaffPage(["admin"]);
  const sp = await searchParams;
  const rangeKey: RangeKey = sp.range && sp.range in RANGES ? (sp.range as RangeKey) : "all";
  const range = RANGES[rangeKey];

  const meta = await one<{ started: string | null; since: string; events: number }>(
    `select (select min(created_at) from insight_events) as started, ${range.since} as since, (select count(*) from insight_events)::int as events`,
  );
  const started = meta?.started ? new Date(meta.started) : null;
  const since = rangeKey === "all" ? (started ?? new Date()) : new Date(meta!.since);
  const S = since.toISOString();

  // Bucket size for the timeline: minutes / hours / days.
  const spanH = (Date.now() - since.getTime()) / 3_600_000;
  const unit = range.unit === "auto" ? (spanH <= 3 ? "minute" : spanH <= 72 ? "hour" : "day") : range.unit;
  const step = unit === "minute" ? (spanH <= 1 ? 1 : 5) : 1;
  const bucket = (expr: string) =>
    step === 1 ? `date_trunc('${unit}', ${expr})` : `(date_trunc('hour', ${expr}) + floor(extract(minute from ${expr}) / ${step}) * interval '${step} minutes')`;

  const [live, sessions, pages, clicks, timeline, hours, homeScroll, sales] = await Promise.all([
    q<{ visitor: string; path: string; country: string | null; city: string | null; device: string | null; browser: string | null; at: string }>(
      `select distinct on (visitor) visitor, path, country, city, device, browser, created_at as at
       from insight_events where created_at > now() - interval '5 minutes' order by visitor, created_at desc`,
    ),
    q<SessionRow>(
      `select session, min(visitor) as visitor, min(created_at) as started, max(created_at) as ended,
         count(*) filter (where type = 'view')::int as views,
         count(*) filter (where type = 'click')::int as clicks,
         coalesce(sum(dwell_ms), 0)::float8 as dwell,
         (array_agg(referrer order by created_at) filter (where type = 'view'))[1] as referrer,
         (array_agg(utm_source order by created_at) filter (where type = 'view'))[1] as utm,
         (array_agg(utm_campaign order by created_at) filter (where type = 'view'))[1] as campaign,
         (array_agg(path order by created_at) filter (where type = 'view'))[1] as landing,
         (array_agg(path order by created_at desc) filter (where type = 'view'))[1] as exit_page,
         (array_agg(country order by created_at) filter (where type = 'view' and country is not null))[1] as country,
         (array_agg(city order by created_at) filter (where type = 'view' and city is not null))[1] as city,
         min(device) as device, min(browser) as browser, min(os) as os,
         bool_or(new_visitor) as is_new,
         bool_or(type = 'view' and (path like '/checkout%' or path like '/try%' or path like '/business%' or path like '/free-video%')) as interest,
         bool_or(type = 'view' and path like '/checkout%') as checkout,
         bool_or(type = 'view' and path like '/free-video%') as free_video
       from insight_events where created_at >= $1
       group by session having count(*) filter (where type = 'view') > 0
       order by min(created_at) desc limit 5000`,
      [S],
    ),
    q<{ path: string; views: number; visitors: number; entries: number; exits: number; dwell: number; scroll: number | null; timed: number }>(
      `with v as (
         select session, visitor, path,
           row_number() over (partition by session order by created_at) as rn,
           row_number() over (partition by session order by created_at desc) as rd
         from insight_events where type = 'view' and created_at >= $1
       ), l as (
         select session, path, sum(dwell_ms) as dwell, max(scroll) as scroll
         from insight_events where type = 'leave' and created_at >= $1 group by session, path
       ), lp as (
         select path, sum(dwell)::float8 as dwell, avg(scroll)::float8 as scroll, count(*)::int as timed from l group by path
       )
       select v.path, count(*)::int as views, count(distinct v.visitor)::int as visitors,
         count(*) filter (where rn = 1)::int as entries, count(*) filter (where rd = 1)::int as exits,
         coalesce(max(lp.dwell), 0)::float8 as dwell, max(lp.scroll) as scroll, coalesce(max(lp.timed), 0)::int as timed
       from v left join lp on lp.path = v.path
       group by v.path order by views desc limit 25`,
      [S],
    ),
    q<{ label: string; href: string | null; clicks: number; visitors: number; page: string }>(
      `select coalesce(label, '(no text)') as label, href, count(*)::int as clicks, count(distinct visitor)::int as visitors, mode() within group (order by path) as page
       from insight_events where type = 'click' and created_at >= $1
       group by coalesce(label, '(no text)'), href order by clicks desc limit 30`,
      [S],
    ),
    q<{ t: string; visitors: number; views: number; clicks: number }>(
      `with e as (
         select type, visitor, ${bucket(`(created_at at time zone '${TZ}')`)} as t
         from insight_events where created_at >= $1 and type in ('view', 'click')
       ), b as (
         select generate_series(${bucket(`($1::timestamptz at time zone '${TZ}')`)}, now() at time zone '${TZ}', interval '${step} ${unit}') as t
       )
       select to_char(b.t, 'YYYY-MM-DD"T"HH24:MI') as t,
         count(distinct e.visitor) filter (where e.type = 'view')::int as visitors,
         count(*) filter (where e.type = 'view')::int as views,
         count(*) filter (where e.type = 'click')::int as clicks
       from b left join e on e.t = b.t group by b.t order by b.t`,
      [S],
    ),
    q<{ h: number; n: number }>(
      `select extract(hour from created_at at time zone '${TZ}')::int as h, count(distinct session)::int as n
       from insight_events where type = 'view' and created_at >= $1 group by 1`,
      [S],
    ),
    one<{ n: number; s25: number; s50: number; s75: number; s90: number }>(
      `with m as (select session, max(scroll) as s from insight_events where type = 'leave' and path = '/' and created_at >= $1 group by session)
       select count(*)::int as n, count(*) filter (where s >= 25)::int as s25, count(*) filter (where s >= 50)::int as s50,
         count(*) filter (where s >= 75)::int as s75, count(*) filter (where s >= 90)::int as s90 from m`,
      [S],
    ),
    one<{ paid: number; revenue: number; free_apps: number; signups: number; messages: number }>(
      `select
         (select count(*) from orders where payment_status = 'paid' and paid_at >= $1)::int as paid,
         (select coalesce(sum(amount_egp), 0) from orders where payment_status = 'paid' and currency = 'USD' and paid_at >= $1)::float8 as revenue,
         (select count(*) from free_video_applications where created_at >= $1)::int as free_apps,
         (select count(*) from users where role = 'client' and created_at >= $1 and email not like '%.invalid')::int as signups,
         (select count(*) from contact_messages where created_at >= $1)::int as messages`,
      [S],
    ),
  ]);

  // Journeys: the latest visits, step by step.
  const recent = sessions.slice(0, 25);
  const steps = recent.length
    ? await q<{ session: string; type: string; path: string; label: string | null; dwell_ms: number | null; scroll: number | null; created_at: string }>(
        `select session, type, path, label, dwell_ms, scroll, created_at from insight_events where session = any($1) order by created_at`,
        [recent.map((s) => s.session)],
      )
    : [];
  const journeys = new Map<string, { kind: "view" | "click"; text: string; at: string; dwell: number; scroll: number }[]>();
  for (const e of steps) {
    const list = journeys.get(e.session) ?? [];
    if (e.type === "view") list.push({ kind: "view", text: pageName(e.path), at: e.created_at, dwell: 0, scroll: 0 });
    else if (e.type === "click") list.push({ kind: "click", text: e.label ?? "(no text)", at: e.created_at, dwell: 0, scroll: 0 });
    else {
      const last = [...list].reverse().find((x) => x.kind === "view" && x.text === pageName(e.path));
      if (last) {
        last.dwell += e.dwell_ms ?? 0;
        last.scroll = Math.max(last.scroll, e.scroll ?? 0);
      }
    }
    journeys.set(e.session, list);
  }

  // Totals for the range.
  const nSessions = sessions.length;
  const visitors = new Set(sessions.map((s) => s.visitor));
  const newVisitors = new Set(sessions.filter((s) => s.is_new).map((s) => s.visitor));
  const views = sessions.reduce((a, s) => a + s.views, 0);
  const clickCount = sessions.reduce((a, s) => a + s.clicks, 0);
  const dwell = sessions.reduce((a, s) => a + Number(s.dwell), 0);
  const bounces = sessions.filter((s) => s.views === 1 && s.clicks === 0).length;
  const engaged = sessions.filter((s) => s.views >= 2 || s.clicks > 0 || Number(s.dwell) >= 30_000).length;

  const withSource = sessions.map((s) => ({ ...s, src: source(s) }));
  const sources = tally(withSource, (s) => s.src, (s) => s.visitor).map((r) => {
    const rows = withSource.filter((s) => s.src === r.key);
    const b = rows.filter((s) => s.views === 1 && s.clicks === 0).length;
    const t = rows.reduce((a, s) => a + Number(s.dwell), 0);
    return { ...r, sub: `${pct(b, rows.length)} bounce · ${dur(t / rows.length)} avg` };
  });
  const countries = tally(sessions, (s) => country(s.country), (s) => s.visitor);
  const cities = tally(sessions.filter((s) => s.city), (s) => `${s.city}${s.country ? `, ${s.country}` : ""}`, (s) => s.visitor);
  const devices = tally(sessions, (s) => (s.device ?? "unknown").replace(/^./, (c) => c.toUpperCase()), (s) => s.visitor);
  const browsers = tally(sessions, (s) => s.browser ?? "Other", (s) => s.visitor);
  const systems = tally(sessions, (s) => s.os ?? "Other", (s) => s.visitor);
  const landings = tally(sessions, (s) => pageName(s.landing ?? "/"), (s) => s.visitor);
  const campaigns = tally(sessions.filter((s) => s.campaign), (s) => s.campaign!, (s) => s.visitor);

  const funnel = [
    { label: "Visits", n: nSessions },
    { label: "Engaged (2+ pages, a click, or 30s+)", n: engaged },
    { label: "Looked at buying (checkout, try, business or free video)", n: sessions.filter((s) => s.interest).length },
    { label: "Opened a checkout", n: sessions.filter((s) => s.checkout).length },
    { label: "Paid orders", n: sales?.paid ?? 0 },
  ];

  const maxT = Math.max(1, ...timeline.map((t) => t.views));
  const hourMax = Math.max(1, ...hours.map((h) => h.n));
  const hourMap = new Map(hours.map((h) => [h.h, h.n]));
  const tLabel = (t: string) => (unit === "day" ? new Date(t + ":00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : t.slice(11, 16));

  const insightsText: string[] = [];
  if (nSessions > 0) {
    const topSrc = sources[0];
    if (topSrc) insightsText.push(`Most visits come from ${topSrc.key} (${pct(topSrc.n, nSessions)}).`);
    insightsText.push(`${pct(bounces, nSessions)} of visits leave after one page without clicking anything.`);
    const mobile = sessions.filter((s) => s.device !== "desktop").length;
    insightsText.push(`${pct(mobile, nSessions)} of visits are on a phone or tablet.`);
    if (homeScroll && homeScroll.n > 0) insightsText.push(`On the home page, ${pct(homeScroll.s50, homeScroll.n)} scroll halfway and ${pct(homeScroll.s90, homeScroll.n)} reach the bottom.`);
    const topClick = clicks[0];
    if (topClick) insightsText.push(`The most-clicked thing is “${topClick.label}” (${num(topClick.clicks)} clicks).`);
    const co = sessions.filter((s) => s.checkout).length;
    if (co) insightsText.push(`${num(co)} visit${co === 1 ? "" : "s"} opened a checkout; ${num(sales?.paid ?? 0)} paid.`);
  }

  return (
    <div className="max-w-[1400px] space-y-6">
      <PageHead eyebrow="Studio · private" title="Insights">
        <AutoRefresh seconds={15} />
      </PageHead>

      <p className="-mt-3 text-[13px] text-stone">
        Every visit to powerstudios.online, live. Tracking started{" "}
        <span className="font-medium text-ink">{started ? `${time(started, true)} (Cairo time)` : "just now. No visits recorded yet."}</span>
        . Your own visits while signed in to the studio don&apos;t count. Only you (admins) can see this page.
      </p>

      <nav className="flex flex-wrap gap-1.5" aria-label="Time range">
        {(Object.keys(RANGES) as RangeKey[]).map((k) => (
          <Link
            key={k}
            href={k === "all" ? "/admin/insights" : `/admin/insights?range=${k}`}
            className={`h-9 rounded-full px-4 text-[13px] font-medium leading-9 transition ${k === rangeKey ? "bg-ink text-white" : "bg-white text-ink/70 hairline hover:text-ink"}`}
          >
            {RANGES[k].label}
          </Link>
        ))}
      </nav>

      {/* Right now */}
      <section className="rounded-[24px] bg-ink p-5 text-white sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-white/50">On the site right now (last 5 min)</p>
            <p className="mt-1 text-[44px] font-semibold leading-none tracking-[-0.05em]">{live.length}</p>
          </div>
          <p className="text-[12px] text-white/50">{live.length ? "Each row is one person." : "Nobody at the moment."}</p>
        </div>
        {live.length > 0 && (
          <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {live.map((l) => (
              <li key={l.visitor} className="rounded-xl bg-white/8 px-3 py-2.5 text-[13px]">
                <p className="truncate font-medium">{pageName(l.path)}</p>
                <p className="truncate text-[12px] text-white/55">
                  {country(l.country)}
                  {l.city ? ` · ${l.city}` : ""} · {l.device} · {l.browser} · {ago(l.at)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Totals */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
        <Kpi label="Visitors" value={num(visitors.size)} hint={`${num(newVisitors.size)} new · ${num(visitors.size - newVisitors.size)} returning`} />
        <Kpi label="Visits" value={num(nSessions)} hint={visitors.size ? `${(nSessions / visitors.size).toFixed(1)} per visitor` : undefined} />
        <Kpi label="Page views" value={num(views)} hint={nSessions ? `${(views / nSessions).toFixed(1)} pages per visit` : undefined} />
        <Kpi label="Clicks" value={num(clickCount)} hint={nSessions ? `${(clickCount / nSessions).toFixed(1)} per visit` : undefined} />
        <Kpi label="Avg time on site" value={nSessions ? dur(dwell / nSessions) : "—"} hint="time the tab was open & visible" />
        <Kpi label="Bounce rate" value={pct(bounces, nSessions)} hint="1 page, no clicks" />
        <Kpi label="Engaged visits" value={pct(engaged, nSessions)} hint={`${num(engaged)} visits`} />
        <Kpi label="Paid orders" value={num(sales?.paid ?? 0)} hint={sales?.revenue ? formatPrice(sales.revenue) : "in this range"} />
      </div>

      {insightsText.length > 0 && (
        <Panel eyebrow="In plain words" title="What visitors are doing">
          <ul className="grid gap-2 text-[14px] text-char md:grid-cols-2">
            {insightsText.map((t) => (
              <li key={t} className="rounded-xl bg-paper px-3.5 py-2.5">{t}</li>
            ))}
          </ul>
        </Panel>
      )}

      {/* Timeline */}
      <Panel eyebrow={unit === "day" ? "Per day" : unit === "hour" ? "Per hour" : `Per ${step === 1 ? "minute" : `${step} minutes`}`} title="Traffic over time">
        {meta?.events ? (
          <>
            <div className="flex h-48 items-end gap-[3px] overflow-x-auto">
              {timeline.map((t) => (
                <div key={t.t} className="group flex h-full min-w-[6px] flex-1 flex-col items-center justify-end" title={`${tLabel(t.t)} · ${t.visitors} visitors · ${t.views} page views · ${t.clicks} clicks`}>
                  <div className="w-full rounded-t-[4px] bg-crimson/85 transition group-hover:bg-crimson" style={{ height: `${(t.views / maxT) * 100}%`, minHeight: t.views ? 3 : 0 }} />
                  <div className="w-full bg-ink/70" style={{ height: `${(t.clicks / maxT) * 40}%`, minHeight: t.clicks ? 2 : 0 }} />
                </div>
              ))}
            </div>
            <div className="mt-2 flex justify-between font-mono text-[11px] text-stone">
              <span>{timeline[0] ? tLabel(timeline[0].t) : ""}</span>
              <span className="flex items-center gap-3">
                <span><span className="mr-1 inline-block h-2 w-2 rounded-sm bg-crimson" />page views</span>
                <span><span className="mr-1 inline-block h-2 w-2 rounded-sm bg-ink/70" />clicks</span>
              </span>
              <span>{timeline.at(-1) ? tLabel(timeline.at(-1)!.t) : ""}</span>
            </div>
          </>
        ) : (
          <Empty>Waiting for the first visit. This page updates by itself.</Empty>
        )}
      </Panel>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel eyebrow="Conversion" title="Funnel">
          <ol className="space-y-3">
            {funnel.map((f, i) => (
              <li key={f.label}>
                <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
                  <span className="font-medium text-ink">{i + 1}. {f.label}</span>
                  <span className="font-mono text-[12px] text-stone">{num(f.n)} · {pct(f.n, funnel[0].n)}</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-mist">
                  <div className="h-full rounded-full bg-gradient-to-r from-burgundy to-crimson" style={{ width: `${funnel[0].n ? Math.max(1.5, (f.n / funnel[0].n) * 100) : 0}%` }} />
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-5 grid grid-cols-3 gap-2 text-center text-[12px] text-stone">
            <div className="rounded-xl bg-paper p-3"><p className="text-[20px] font-semibold text-ink">{num(sales?.free_apps ?? 0)}</p>free-video applications</div>
            <div className="rounded-xl bg-paper p-3"><p className="text-[20px] font-semibold text-ink">{num(sales?.signups ?? 0)}</p>new accounts</div>
            <div className="rounded-xl bg-paper p-3"><p className="text-[20px] font-semibold text-ink">{num(sales?.messages ?? 0)}</p>contact messages</div>
          </div>
        </Panel>

        <Panel eyebrow="Acquisition" title="Where visitors come from">
          <Bars rows={sources.slice(0, 10)} total={nSessions} />
          {campaigns.length > 0 && (
            <div className="mt-5">
              <p className="eyebrow mb-2">Campaigns (utm_campaign)</p>
              <Bars rows={campaigns.slice(0, 6)} total={nSessions} />
            </div>
          )}
        </Panel>
      </div>

      {/* Pages */}
      <Panel eyebrow="Content" title="Pages">
        {pages.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[13px]">
              <thead className="text-[11px] uppercase tracking-[0.1em] text-stone">
                <tr className="border-b border-line">
                  <th className="py-2 pr-3 font-medium">Page</th>
                  <th className="py-2 pr-3 text-right font-medium">Views</th>
                  <th className="py-2 pr-3 text-right font-medium">Visitors</th>
                  <th className="py-2 pr-3 text-right font-medium">Avg time</th>
                  <th className="py-2 pr-3 text-right font-medium">Avg scroll</th>
                  <th className="py-2 pr-3 text-right font-medium">Landed here</th>
                  <th className="py-2 text-right font-medium">Left from here</th>
                </tr>
              </thead>
              <tbody>
                {pages.map((p) => (
                  <tr key={p.path} className="border-b border-line/60 last:border-0">
                    <td className="py-2.5 pr-3"><span className="font-medium text-ink">{pageName(p.path)}</span> <span className="font-mono text-[11px] text-stone">{p.path}</span></td>
                    <td className="py-2.5 pr-3 text-right font-mono">{num(p.views)}</td>
                    <td className="py-2.5 pr-3 text-right font-mono">{num(p.visitors)}</td>
                    <td className="py-2.5 pr-3 text-right font-mono">{dur(p.dwell / Math.max(1, p.views))}</td>
                    <td className="py-2.5 pr-3 text-right font-mono">{p.scroll == null ? "—" : `${Math.round(p.scroll)}%`}</td>
                    <td className="py-2.5 pr-3 text-right font-mono">{num(p.entries)}</td>
                    <td className="py-2.5 text-right font-mono">{num(p.exits)} <span className="text-stone">({pct(p.exits, p.views)})</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>No page views yet.</Empty>
        )}
      </Panel>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel eyebrow="Behaviour" title="What people click">
          {clicks.length ? (
            <ul className="divide-y divide-line/60">
              {clicks.map((c) => (
                <li key={`${c.label}|${c.href}`} className="flex items-center justify-between gap-3 py-2 text-[13px]">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">{c.label}</p>
                    <p className="truncate font-mono text-[11px] text-stone">
                      on {pageName(c.page)}
                      {c.href ? ` → ${c.href}` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-[12px] text-stone">
                    <span className="text-[14px] font-semibold text-ink">{num(c.clicks)}</span> · {num(c.visitors)} ppl
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No clicks yet.</Empty>
          )}
        </Panel>

        <div className="space-y-6">
          <Panel eyebrow="Behaviour" title="How far people scroll the home page">
            {homeScroll && homeScroll.n > 0 ? (
              <Bars
                unit="visits"
                total={homeScroll.n}
                rows={[
                  { key: "Scrolled a quarter", n: homeScroll.s25 },
                  { key: "Scrolled halfway", n: homeScroll.s50 },
                  { key: "Scrolled three quarters", n: homeScroll.s75 },
                  { key: "Reached the bottom", n: homeScroll.s90 },
                ]}
              />
            ) : (
              <Empty>No home page visits with scroll data yet.</Empty>
            )}
          </Panel>
          <Panel eyebrow="Behaviour" title="First page people land on">
            <Bars rows={landings.slice(0, 6)} total={nSessions} />
          </Panel>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        <Panel eyebrow="Audience" title="Countries">
          <Bars rows={countries.slice(0, 10)} total={nSessions} />
        </Panel>
        <Panel eyebrow="Audience" title="Cities">
          {cities.length ? <Bars rows={cities.slice(0, 10)} total={nSessions} /> : <Empty>City data appears on the live site.</Empty>}
        </Panel>
        <Panel eyebrow="Technology" title="Devices & systems">
          <Bars rows={devices} total={nSessions} />
          <div className="mt-5">
            <Bars rows={systems.slice(0, 6)} total={nSessions} />
          </div>
        </Panel>
        <Panel eyebrow="Technology" title="Browsers & apps">
          <Bars rows={browsers.slice(0, 10)} total={nSessions} />
        </Panel>
      </div>

      <Panel eyebrow="Timing" title="Busiest hours (Cairo time)">
        <div className="flex h-28 items-end gap-1">
          {Array.from({ length: 24 }, (_, h) => {
            const n = hourMap.get(h) ?? 0;
            return (
              <div key={h} className="flex h-full flex-1 flex-col items-center gap-1" title={`${String(h).padStart(2, "0")}:00 · ${n} visits`}>
                <div className="flex w-full flex-1 items-end">
                  <div className="w-full rounded-t-[4px] bg-ink/80" style={{ height: `${(n / hourMax) * 100}%`, minHeight: n ? 3 : 0 }} />
                </div>
                <span className="font-mono text-[9px] text-stone">{h % 3 === 0 ? String(h).padStart(2, "0") : ""}</span>
              </div>
            );
          })}
        </div>
      </Panel>

      {/* Journeys */}
      <Panel eyebrow="Behaviour" title="Latest visits, step by step">
        {recent.length ? (
          <ul className="space-y-3">
            {recent.map((s) => {
              const j = journeys.get(s.session) ?? [];
              return (
                <li key={s.session} className="rounded-2xl bg-paper p-3.5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-stone">
                    <span className="font-medium text-ink">{country(s.country)}{s.city ? ` · ${s.city}` : ""}</span>
                    <span>{s.device} · {s.os} · {s.browser}</span>
                    <span>from <span className="font-medium text-ink">{source(s)}</span></span>
                    <span>{s.is_new ? "new visitor" : "returning visitor"}</span>
                    <span>{time(s.started, true)} · {dur(Number(s.dwell))} on site</span>
                    {s.checkout && <span className="rounded-full bg-crimson/10 px-2 py-0.5 font-medium text-crimson">opened checkout</span>}
                    {s.free_video && <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 font-medium text-emerald-700">free video page</span>}
                  </div>
                  <ol className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[12px]">
                    {j.map((st, i) => (
                      <li key={i} className="flex items-center gap-1.5">
                        {i > 0 && <span className="text-stone/60">→</span>}
                        {st.kind === "view" ? (
                          <span className="rounded-lg bg-white px-2 py-1 font-medium text-ink hairline" title={time(st.at)}>
                            📄 {st.text}
                            {st.dwell || st.scroll ? <span className="ml-1 font-normal text-stone">{dur(st.dwell)}{st.scroll ? ` · ${st.scroll}%` : ""}</span> : null}
                          </span>
                        ) : (
                          <span className="rounded-lg bg-ink px-2 py-1 text-white" title={time(st.at)}>👆 {st.text}</span>
                        )}
                      </li>
                    ))}
                  </ol>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty>No visits in this range yet.</Empty>
        )}
      </Panel>
    </div>
  );
}
