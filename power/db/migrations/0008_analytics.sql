-- Site analytics: anonymous page views and button clicks for the studio's Analytics page.
create table if not exists site_events (
  id bigint generated always as identity primary key,
  type text not null check (type in ('view', 'click')),
  path text not null,
  target text,
  visitor text not null,
  referrer text,
  device text,
  created_at timestamptz not null default now()
);
create index if not exists site_events_created_idx on site_events(created_at);
create index if not exists site_events_type_idx on site_events(type, created_at);

-- When an order was paid, so revenue lands in the right month.
alter table orders add column if not exists paid_at timestamptz;
update orders set paid_at = updated_at where paid_at is null and payment_status in ('paid', 'demo_paid');
create index if not exists orders_paid_at_idx on orders(paid_at)
