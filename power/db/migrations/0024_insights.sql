-- Insights: detailed, anonymous visitor behaviour for the private Admin → Insights page.
-- One row per page view, click, or page exit (time on page + scroll depth). No names, emails or IP addresses.
create table if not exists insight_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  type text not null check (type in ('view', 'click', 'leave')),
  visitor text not null,
  session text not null,
  new_visitor boolean not null default false,
  path text not null,
  label text,
  href text,
  referrer text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  country text,
  city text,
  device text,
  browser text,
  os text,
  screen int,
  dwell_ms int,
  scroll int
);
create index if not exists insight_events_created_idx on insight_events(created_at);
create index if not exists insight_events_session_idx on insight_events(session, created_at);
create index if not exists insight_events_type_idx on insight_events(type, created_at)
