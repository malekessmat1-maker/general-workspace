-- Client accounts (sign up / Google), checkout email + terms, automatic emails and invoices.
alter table users add column if not exists google_sub text;
create unique index if not exists users_google_sub_idx on users(google_sub);
alter table orders add column if not exists terms_accepted_at timestamptz;
alter table orders add column if not exists invoice_number text;
create table if not exists email_log (
  id text primary key,
  kind text not null,
  to_email text not null,
  subject text not null,
  status text not null,
  error text,
  order_id text,
  user_id text,
  created_at timestamptz not null default now()
);
-- One purchase email per order, even when payment is confirmed twice (webhook + redirect).
create unique index if not exists email_log_purchase_idx on email_log(order_id) where kind = 'purchase' and status = 'sent';
create index if not exists email_log_created_idx on email_log(created_at desc)
