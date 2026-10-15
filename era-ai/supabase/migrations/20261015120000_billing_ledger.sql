-- Era AI · credit accounting and spending control (billing v2)
--
-- APPLIED to Supabase (project hwodwdsotsjhkgrwyjno) on 2026-10-15 with the owner's
-- approval, as five migrations billing_ledger_part1..part5 (this file without its
-- comment lines; verified identical by function/column/constraint/index fingerprints).
-- Nothing here changes existing tables; it adds a separate, non-exposed `billing`
-- schema. Billable submissions start BLOCKED (billing.controls) until an operator
-- lifts the block, and no provider path is enabled in code without an enforceable
-- maximum cost (src/lib/billing/capabilities.ts).
--
-- Rules implemented here (deterministic, no AI involved):
--  * Entitlement lives in lots: one per paid grant (plan allowance or upgrade
--    difference) or operator adjustment, per unit ('generation' credits, 'export'
--    quarter-minutes). Integers only. Every lot keeps
--        amount = unspent + consumed + expired + revoked,   reserved <= unspent
--    and every change to unspent/reserved writes an append-only ledger row in the
--    same transaction, so balances can always be re-derived and audited.
--  * remaining = sum(unspent), reserved = sum(reserved), available = remaining - reserved.
--    Deficits are never hidden by clamping: they are recorded as shortfalls.
--  * Grants only come from verified, paid payments, exactly once per payment.
--  * Renewal: unused credits of the subscription's earlier periods carry over up to
--    the renewing plan's rollover limit; the rest expires; then the new allowance is
--    granted. Reserved credits are committed funding and never expire at a renewal;
--    if they are released later, only the current period's remaining rollover
--    headroom is kept.
--  * Upgrade: only the positive difference between the new plan and the highest
--    level already granted in the current period, after the upgrade payment.
--  * Every billable operation first reserves its enforceable maximum cost, under the
--    account lock, together with the global block, freeze, shortfall and
--    one-active-job checks. Settlement consumes the authoritative usage and releases
--    the rest. Usage above the reservation is a cap breach: shortfall, critical
--    incident, account frozen and all new submissions blocked.
--  * Refund / chargeback of a payment revokes its unreserved unspent credits,
--    stops work it funds, and records already-spent credits as a shortfall that
--    freezes new paid work until an operator resolves it.
--
-- Payment provider: none is assumed. Subscriptions, payments, refunds, disputes and
-- failed payments are recorded in a provider-neutral form (provider name + the
-- provider's own reference); src/lib/billing/payments/ turns a selected provider's
-- signed webhooks into these calls. Renewal credits are granted only when a
-- renewal payment is confirmed paid, never because a renewal date arrives.
--
-- Access: billing tables are not readable by anon/authenticated at all. Every read
-- and write goes through token-gated SECURITY DEFINER `public.server_billing_*`
-- functions (the token is ERA_SERVER_TOKEN, held only by the server).

create schema if not exists billing;
revoke all on schema billing from public;

-- ── Tables ──────────────────────────────────────────────────────────────────

-- Global controls. One row. New billable submissions start blocked.
create table billing.controls (
  id                  smallint primary key default 1 check (id = 1),
  submissions_blocked boolean not null default true,
  reason              text not null default 'Billable submissions start blocked until an operator enables them.' check (char_length(reason) between 1 and 500),
  updated_by          text not null default 'migration' check (char_length(updated_by) between 1 and 200),
  updated_at          timestamptz not null default now()
);
insert into billing.controls (id) values (1);

-- One row per customer with billing activity: the lock that serialises all of
-- their billing changes, and the freeze on new paid work.
create table billing.accounts (
  user_id       uuid primary key references public.profiles(id),
  frozen        boolean not null default false,
  frozen_reason text check (char_length(frozen_reason) <= 500),
  frozen_at     timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Subscriptions as last reported by the payment provider (newest provider update wins).
-- Card details never reach Era: the provider stores the payment method; Era only
-- knows whether one is on file.
create table billing.subscriptions (
  id                        uuid primary key default gen_random_uuid(),
  provider                  text not null check (provider ~ '^[a-z0-9_-]{2,40}$'),
  provider_subscription_id  text not null check (char_length(provider_subscription_id) between 1 and 100),
  user_id                   uuid not null references billing.accounts(user_id),
  customer_ref              text check (char_length(customer_ref) <= 100),
  price_ref                 text check (char_length(price_ref) <= 100),
  plan_id                   text check (char_length(plan_id) <= 40),
  status                    text not null check (status in ('incomplete', 'trialing', 'active', 'past_due', 'unpaid', 'paused', 'canceled', 'expired')),
  current_period_end        timestamptz,
  cancel_at_period_end      boolean not null default false,
  ended_at                  timestamptz,
  payment_method_status     text not null default 'unknown' check (payment_method_status in ('present', 'missing', 'unknown')),
  payment_method_updated_at timestamptz,
  last_payment_failed_at    timestamptz,
  provider_updated_at       timestamptz not null,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  unique (provider, provider_subscription_id)
);

-- Verified, paid payments. Pending or failed payments never get a row.
create table billing.payments (
  id                  uuid primary key default gen_random_uuid(),
  provider            text not null check (provider ~ '^[a-z0-9_-]{2,40}$'),
  provider_payment_id text not null check (char_length(provider_payment_id) between 1 and 100),
  user_id             uuid not null references billing.accounts(user_id),
  subscription_id     uuid not null references billing.subscriptions(id),
  kind                text not null check (kind in ('initial', 'renewal', 'upgrade')),
  plan_id             text not null check (char_length(plan_id) between 1 and 40),
  amount_cents        bigint not null check (amount_cents >= 0),
  currency            text not null check (currency ~ '^[A-Z]{3}$'),
  status              text not null default 'paid' check (status in ('paid', 'partially_refunded', 'refunded', 'charged_back')),
  refunded_cents      bigint not null default 0 check (refunded_cents >= 0),
  test_mode           boolean not null default false,
  paid_at             timestamptz not null,
  created_at          timestamptz not null default now(),
  unique (provider, provider_payment_id)
);

-- Billing periods: one per paid initial/renewal payment, with a snapshot of the
-- plan terms at that time, so later plan changes never rewrite earlier purchases.
create table billing.periods (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null references billing.accounts(user_id),
  subscription_id       uuid not null references billing.subscriptions(id),
  seq                   integer not null check (seq >= 1),
  payment_id            uuid not null unique references billing.payments(id),
  plan_id               text not null,
  starts_at             timestamptz not null,
  gen_allowance         bigint not null check (gen_allowance >= 0),
  export_allowance      bigint not null check (export_allowance >= 0),
  gen_rollover_limit    bigint not null check (gen_rollover_limit >= 0),
  export_rollover_limit bigint not null check (export_rollover_limit >= 0),
  gen_carried_in        bigint not null default 0 check (gen_carried_in >= 0),
  export_carried_in     bigint not null default 0 check (export_carried_in >= 0),
  gen_released_kept     bigint not null default 0 check (gen_released_kept >= 0),
  export_released_kept  bigint not null default 0 check (export_released_kept >= 0),
  -- Highest plan allowance granted in this period: an upgrade grants only what is above it.
  gen_level             bigint not null check (gen_level >= 0),
  export_level          bigint not null check (export_level >= 0),
  created_at            timestamptz not null default now(),
  unique (subscription_id, seq),
  check (gen_carried_in + gen_released_kept <= gen_rollover_limit),
  check (export_carried_in + export_released_kept <= export_rollover_limit)
);

-- Upgrades Era asked the payment provider for (charged immediately, prorated).
create table billing.plan_changes (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references billing.accounts(user_id),
  subscription_id uuid not null references billing.subscriptions(id),
  from_plan_id    text,
  to_plan_id      text not null check (char_length(to_plan_id) between 1 and 40),
  status          text not null default 'requested' check (status in ('requested', 'applied', 'failed', 'superseded')),
  payment_id      uuid references billing.payments(id),
  requested_by    text not null check (char_length(requested_by) between 1 and 200),
  detail          text check (char_length(detail) <= 500),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- Entitlement lots.
create table billing.lots (
  id         uuid primary key default gen_random_uuid(),
  ord        bigint generated always as identity unique,
  user_id    uuid not null references billing.accounts(user_id),
  unit       text not null check (unit in ('generation', 'export')),
  kind       text not null check (kind in ('plan', 'upgrade', 'adjustment')),
  payment_id uuid references billing.payments(id),
  period_id  uuid references billing.periods(id),
  amount     bigint not null check (amount > 0),
  unspent    bigint not null check (unspent >= 0),
  reserved   bigint not null default 0 check (reserved >= 0),
  consumed   bigint not null default 0 check (consumed >= 0),
  expired    bigint not null default 0 check (expired >= 0),
  revoked    bigint not null default 0 check (revoked >= 0),
  -- Set when the funding payment is refunded or charged back: nothing is ever returned to the lot again.
  revoked_at timestamptz,
  granted_at timestamptz not null default now(),
  check (amount = unspent + consumed + expired + revoked),
  check (reserved <= unspent),
  check ((kind = 'adjustment') = (payment_id is null)),
  check ((kind = 'adjustment') = (period_id is null))
);
create index lots_user_unit_idx on billing.lots (user_id, unit, ord);
create index lots_payment_idx on billing.lots (payment_id);
create index lots_period_idx on billing.lots (period_id);

-- Billable operations (one provider job each). The intent is stored before submission.
create table billing.operations (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references billing.accounts(user_id),
  client_request_id   text not null check (char_length(client_request_id) between 8 and 80),
  project_ref         text references public.projects(ref),
  parent_operation_id uuid references billing.operations(id),
  video_job_id        uuid,
  kind                text not null check (kind in ('generate', 'revise', 'render')),
  provider            text not null check (provider ~ '^[a-z0-9_-]{2,40}$'),
  -- provider_cap / guaranteed_max: an enforceable maximum is reserved. estimate_margin: the owner
  -- accepted a capped risk for a provider without one (Motionvid): the provider's own estimate plus
  -- a safety margin is set aside, the customer is charged the real cost but never more than that,
  -- and anything above it is Era's cost (recorded as an overrun, new jobs pause until checked).
  cost_control        text not null check (cost_control in ('provider_cap', 'guaranteed_max', 'estimate_margin')),
  max_generation      bigint not null check (max_generation >= 0),
  max_export          bigint not null check (max_export >= 0),
  request             jsonb not null default '{}'::jsonb,
  state               text not null default 'reserved' check (state in (
                        'reserved', 'submitting', 'submission_uncertain', 'running', 'stopping',
                        'completed', 'failed', 'canceled', 'reconciling', 'settled', 'released')),
  provider_job_id     text check (char_length(provider_job_id) between 1 and 200),
  attempts            integer not null default 0 check (attempts >= 0),
  next_attempt_at     timestamptz,
  stop_requested_at   timestamptz,
  stop_reason         text check (char_length(stop_reason) <= 300),
  -- Why it was stopped, for the customer's screen (the reason above is free text for people).
  stop_code           text check (stop_code in ('customer', 'operator', 'funding_reversed', 'out_of_credits', 'daily_limit')),
  margin_percent      integer check (margin_percent between 0 and 100),
  provider_estimate   jsonb,
  overrun_generation  bigint not null default 0 check (overrun_generation >= 0),
  overrun_export      bigint not null default 0 check (overrun_export >= 0),
  -- The provider's whole-account balance just before the job spent anything, and after it finished
  -- (for the cross-check; never used to work out a customer's charge).
  provider_balance_before bigint,
  provider_balance_after  bigint,
  -- Failed attempts to copy a finished video into Era's storage (flagged after a few).
  delivery_attempts   integer not null default 0 check (delivery_attempts >= 0),
  terminal_status     text check (terminal_status in ('completed', 'failed', 'canceled')),
  result              jsonb,
  partial_result      jsonb,
  detail              text check (char_length(detail) <= 500),
  -- Usage reports disagreed: nothing is settled until a person reconciles it.
  usage_conflict      boolean not null default false,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  submitted_at        timestamptz,
  terminal_at         timestamptz,
  closed_at           timestamptz,
  unique (user_id, client_request_id),
  unique (provider, provider_job_id),
  check (max_generation + max_export > 0)
);
-- One active job per account, enforced by the database (initial business rule).
create unique index operations_one_active_per_user on billing.operations (user_id)
  where state in ('reserved', 'submitting', 'submission_uncertain', 'running', 'stopping');
create index operations_state_idx on billing.operations (state, next_attempt_at);
create index operations_project_idx on billing.operations (project_ref);

-- What each operation holds, per unit, and from which lots (in allocation order).
create table billing.reservations (
  id           uuid primary key default gen_random_uuid(),
  operation_id uuid not null references billing.operations(id),
  user_id      uuid not null references billing.accounts(user_id),
  unit         text not null check (unit in ('generation', 'export')),
  amount       bigint not null check (amount > 0),
  consumed     bigint not null default 0 check (consumed >= 0),
  released     bigint not null default 0 check (released >= 0),
  status       text not null default 'held' check (status in ('held', 'settled', 'released')),
  created_at   timestamptz not null default now(),
  closed_at    timestamptz,
  unique (operation_id, unit),
  check (consumed + released <= amount),
  check (status = 'held' or consumed + released = amount)
);

create table billing.reservation_lots (
  reservation_id uuid not null references billing.reservations(id),
  lot_id         uuid not null references billing.lots(id),
  seq            integer not null check (seq >= 1),
  amount         bigint not null check (amount > 0),
  consumed       bigint not null default 0 check (consumed >= 0),
  released       bigint not null default 0 check (released >= 0),
  primary key (reservation_id, lot_id),
  unique (reservation_id, seq),
  check (consumed + released <= amount)
);
create index reservation_lots_lot_idx on billing.reservation_lots (lot_id);

-- Usage reports, kept exactly as received. The same report twice is a duplicate.
create table billing.usage_reports (
  id           uuid primary key default gen_random_uuid(),
  operation_id uuid not null references billing.operations(id),
  unit         text not null check (unit in ('generation', 'export')),
  mode         text not null check (mode in ('cumulative', 'incremental')),
  source       text not null check (char_length(source) between 1 and 60),
  source_ref   text not null check (char_length(source_ref) between 1 and 200),
  quantity     bigint not null check (quantity >= 0),
  final        boolean not null default false,
  actor        text not null check (char_length(actor) between 1 and 200),
  reported_at  timestamptz not null default now(),
  -- The identical report twice is one report. A running (cumulative) total may be
  -- re-reported under the same reference as it grows; see server_billing_record_usage.
  unique (operation_id, unit, source, source_ref, mode, quantity, final)
);

-- Append-only ledger: every change to unspent (amount) or reserved (reserved_delta).
create table billing.ledger (
  id              bigint generated always as identity primary key,
  user_id         uuid not null,
  unit            text not null check (unit in ('generation', 'export')),
  entry           text not null check (entry in ('grant', 'upgrade_grant', 'expire', 'reserve', 'consume', 'release', 'revoke', 'adjust')),
  amount          bigint not null,
  reserved_delta  bigint not null default 0,
  remaining_after bigint not null,
  reserved_after  bigint not null,
  lot_id          uuid,
  payment_id      uuid,
  period_id       uuid,
  operation_id    uuid,
  reservation_id  uuid,
  provider_job_id text,
  project_ref     text,
  actor           text not null check (char_length(actor) between 1 and 200),
  reason          text not null check (char_length(reason) between 1 and 500),
  created_at      timestamptz not null default now()
);
create index ledger_user_idx on billing.ledger (user_id, id);
create index ledger_operation_idx on billing.ledger (operation_id);

create function billing.ledger_append_only() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'billing.ledger is append-only' using errcode = '42501';
end $$;
create trigger ledger_append_only before update or delete on billing.ledger
  for each row execute function billing.ledger_append_only();
create trigger ledger_no_truncate before truncate on billing.ledger
  for each statement execute function billing.ledger_append_only();

-- Unfunded usage or spent credits whose payment was reversed. Freezes new paid work.
create table billing.shortfalls (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references billing.accounts(user_id),
  unit         text not null check (unit in ('generation', 'export')),
  amount       bigint not null check (amount > 0),
  cause        text not null check (cause in ('refund', 'chargeback', 'usage_excess')),
  payment_id   uuid references billing.payments(id),
  operation_id uuid references billing.operations(id),
  status       text not null default 'open' check (status in ('open', 'resolved')),
  resolution   text check (char_length(resolution) <= 500),
  resolved_by  text,
  resolved_at  timestamptz,
  created_at   timestamptz not null default now()
);
create index shortfalls_user_idx on billing.shortfalls (user_id, status);

-- Things a person must look at. `blocks_account` incidents keep the account frozen until resolved.
create table billing.incidents (
  id             uuid primary key default gen_random_uuid(),
  kind           text not null check (kind in (
                   'cap_breach', 'missing_usage', 'conflicting_usage', 'late_usage', 'uncertain_submission',
                   'stuck_operation', 'shortfall', 'partial_refund_review', 'upgrade_refunded',
                   'payment_unmatched', 'payment_amount_mismatch', 'plan_change_unmatched', 'out_of_order_payment',
                   'test_payment', 'subscription_owner_mismatch', 'event_unprocessable', 'non_integer_usage', 'payment_disputed',
                   'duplicate_subscription', 'cost_overrun', 'unreported_provider_usage', 'provider_usage_mismatch')),
  severity       text not null check (severity in ('warning', 'critical')),
  user_id        uuid,
  operation_id   uuid,
  payment_id     uuid,
  blocks_account boolean not null default false,
  details        jsonb not null default '{}'::jsonb,
  dedupe_key     text unique check (char_length(dedupe_key) <= 300),
  status         text not null default 'open' check (status in ('open', 'resolved')),
  resolved_by    text,
  resolved_reason text check (char_length(resolved_reason) <= 500),
  resolved_at    timestamptz,
  created_at     timestamptz not null default now()
);
create index incidents_open_idx on billing.incidents (status, created_at);

-- Raw, signature-verified payment events: stored first, processed idempotently,
-- retried by the sweep when processing fails (payment succeeded, we failed).
create table billing.provider_events (
  id          uuid primary key default gen_random_uuid(),
  provider    text not null check (provider ~ '^[a-z0-9_-]{2,40}$'),
  event_name  text not null check (char_length(event_name) between 1 and 80),
  dedupe_key  text not null check (char_length(dedupe_key) between 1 and 300),
  payload     jsonb not null,
  status      text not null default 'received' check (status in ('received', 'processed', 'ignored', 'pending_retry', 'needs_review')),
  attempts    integer not null default 0,
  last_error  text check (char_length(last_error) <= 1000),
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  unique (provider, dedupe_key)
);
create index provider_events_status_idx on billing.provider_events (status, received_at);

-- Every operator action (who, what, why).
create table billing.audit_log (
  id         bigint generated always as identity primary key,
  actor      text not null check (char_length(actor) between 1 and 200),
  action     text not null check (char_length(action) between 1 and 60),
  target     text,
  reason     text not null check (char_length(reason) between 1 and 500),
  details    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create trigger audit_log_append_only before update or delete on billing.audit_log
  for each row execute function billing.ledger_append_only();

-- Work a customer asked for that couldn't start (not enough allowance, frozen, blocked...).
-- Kept so nothing is lost; it only starts again when the customer presses Resume.
create table billing.drafts (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references billing.accounts(user_id),
  client_request_id   text not null check (char_length(client_request_id) between 8 and 80),
  project_ref         text references public.projects(ref),
  parent_operation_id uuid references billing.operations(id),
  kind                text not null check (kind in ('generate', 'revise', 'render')),
  provider            text not null check (provider ~ '^[a-z0-9_-]{2,40}$'),
  request             jsonb not null,
  max_generation      bigint not null check (max_generation >= 0),
  max_export          bigint not null check (max_export >= 0),
  reason              text not null check (char_length(reason) between 1 and 60),
  status              text not null default 'waiting' check (status in ('waiting', 'resumed', 'discarded')),
  resumed_operation_id uuid references billing.operations(id),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (user_id, client_request_id)
);

-- Failed payment attempts (renewals and plan changes). They never grant anything;
-- they are kept for the customer, the operator and dunning visibility.
create table billing.payment_failures (
  id              uuid primary key default gen_random_uuid(),
  provider        text not null check (provider ~ '^[a-z0-9_-]{2,40}$'),
  provider_payment_id text not null check (char_length(provider_payment_id) between 1 and 100),
  attempt         integer not null check (attempt >= 1),
  subscription_id uuid references billing.subscriptions(id),
  user_id         uuid references billing.accounts(user_id),
  reason          text not null check (reason in ('initial', 'renewal', 'plan_change')),
  amount_cents    bigint check (amount_cents >= 0),
  currency        text check (currency ~ '^[A-Z]{3}$'),
  failure_code    text check (char_length(failure_code) <= 80),
  next_retry_at   timestamptz,
  final           boolean not null default false,
  occurred_at     timestamptz not null,
  created_at      timestamptz not null default now(),
  unique (provider, provider_payment_id, attempt)
);
create index payment_failures_recent_idx on billing.payment_failures (occurred_at desc);

-- Customer notifications (renewal reminders, failed payments…), claimed before sending
-- so each one goes out once even when webhooks repeat or the sweep runs twice.
create table billing.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references billing.accounts(user_id),
  kind       text not null check (kind in ('renewal_reminder', 'payment_failed', 'payment_method_needed', 'plan_cancelled')),
  dedupe_key text not null unique check (char_length(dedupe_key) between 1 and 300),
  status     text not null default 'sending' check (status in ('sending', 'sent', 'failed')),
  details    jsonb not null default '{}'::jsonb,
  attempts   integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Cross-checks of the provider's own account balance against what Era recorded (estimate_margin providers).
--   job: one job that ran alone: balance before − balance after should equal its reported cost.
--   gap: between two jobs: the balance should not drop when no job was running.
create table billing.provider_checks (
  id           uuid primary key default gen_random_uuid(),
  provider     text not null check (provider ~ '^[a-z0-9_-]{2,40}$'),
  operation_id uuid not null references billing.operations(id),
  kind         text not null check (kind in ('job', 'gap')),
  expected     bigint not null,
  observed     bigint not null,
  difference   bigint not null,
  details      jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now(),
  unique (operation_id, kind)
);
create index provider_checks_recent_idx on billing.provider_checks (created_at desc);

-- What capped-risk jobs commit at their provider, per UTC day, across every customer (the daily
-- limit). Each set-aside is counted on the day it was made; it is given back only when the
-- provider's real cost is known (completed with reported usage) or nothing was ever sent. A job
-- that failed or was cancelled after it was sent keeps its full set-aside counted, because the
-- provider reports no cost for it and may still have charged.
create table billing.provider_spend (
  id           bigint generated always as identity primary key,
  provider     text not null check (provider ~ '^[a-z0-9_-]{2,40}$'),
  operation_id uuid not null references billing.operations(id),
  day          date not null default ((now() at time zone 'utc')::date),
  amount       bigint not null,
  reason       text not null check (reason in ('set_aside', 'estimate', 'overrun', 'returned')),
  created_at   timestamptz not null default now()
);
create index provider_spend_day_idx on billing.provider_spend (provider, day);
create index provider_spend_operation_idx on billing.provider_spend (operation_id);

-- Nobody but the functions below may touch these tables.
do $$
declare t text;
begin
  foreach t in array array['controls', 'accounts', 'subscriptions', 'payments', 'periods', 'plan_changes', 'lots', 'operations',
                           'reservations', 'reservation_lots', 'usage_reports', 'ledger', 'shortfalls', 'incidents', 'provider_events', 'audit_log', 'drafts',
                           'payment_failures', 'notifications', 'provider_checks', 'provider_spend'] loop
    execute format('alter table billing.%I enable row level security', t);
    execute format('revoke all on billing.%I from public', t);
  end loop;
end $$;

-- ── Internal helpers (not callable by clients) ──────────────────────────────

create function billing.assert_token(p_token text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_token is null or not exists (select 1 from private.server_secret s where s.id = 1 and s.token = p_token) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end $$;

create function billing.assert_actor(p_actor text, p_reason text) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if p_actor is null or char_length(btrim(p_actor)) = 0 or char_length(p_actor) > 200 then
    raise exception 'an actor is required' using errcode = '22023';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) < 3 or char_length(p_reason) > 500 then
    raise exception 'a reason is required' using errcode = '22023';
  end if;
end $$;

-- Locks the customer's billing account (creating it on first use). Every billing
-- change for a customer takes this lock first, so their changes never interleave.
create function billing.lock_account(p_user_id uuid) returns billing.accounts
language plpgsql security definer set search_path = '' as $$
declare v billing.accounts;
begin
  if p_user_id is null or not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'unknown user' using errcode = 'P0002';
  end if;
  insert into billing.accounts (user_id) values (p_user_id) on conflict do nothing;
  select * into v from billing.accounts where user_id = p_user_id for update;
  return v;
end $$;

create function billing.totals(p_user_id uuid, p_unit text, out remaining bigint, out reserved bigint)
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(l.unspent), 0)::bigint, coalesce(sum(l.reserved), 0)::bigint
    from billing.lots l where l.user_id = p_user_id and l.unit = p_unit
$$;

create function billing.open_shortfall(p_user_id uuid, p_unit text) returns bigint
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(s.amount), 0)::bigint from billing.shortfalls s
   where s.user_id = p_user_id and s.unit = p_unit and s.status = 'open'
$$;

-- Writes one ledger row, after the lot change it describes has been applied.
create function billing.log(
  p_user_id uuid, p_unit text, p_entry text, p_amount bigint, p_reserved_delta bigint,
  p_lot_id uuid, p_operation_id uuid, p_reservation_id uuid, p_actor text, p_reason text
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  t record;
  v_payment uuid;
  v_period uuid;
  v_job text;
  v_ref text;
begin
  select * into t from billing.totals(p_user_id, p_unit);
  if p_lot_id is not null then
    select l.payment_id, l.period_id into v_payment, v_period from billing.lots l where l.id = p_lot_id;
  end if;
  if p_operation_id is not null then
    select o.provider_job_id, o.project_ref into v_job, v_ref from billing.operations o where o.id = p_operation_id;
  end if;
  insert into billing.ledger (user_id, unit, entry, amount, reserved_delta, remaining_after, reserved_after,
                              lot_id, payment_id, period_id, operation_id, reservation_id, provider_job_id, project_ref, actor, reason)
  values (p_user_id, p_unit, p_entry, p_amount, p_reserved_delta, t.remaining, t.reserved,
          p_lot_id, v_payment, v_period, p_operation_id, p_reservation_id, v_job, v_ref, p_actor, left(p_reason, 500));
end $$;

create function billing.audit(p_actor text, p_action text, p_target text, p_reason text, p_details jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into billing.audit_log (actor, action, target, reason, details)
  values (p_actor, p_action, p_target, left(p_reason, 500), coalesce(p_details, '{}'::jsonb))
$$;

-- Opens an incident once per dedupe key; returns its id.
create function billing.raise_incident(
  p_kind text, p_severity text, p_user_id uuid, p_operation_id uuid, p_payment_id uuid,
  p_blocks_account boolean, p_details jsonb, p_dedupe_key text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  insert into billing.incidents (kind, severity, user_id, operation_id, payment_id, blocks_account, details, dedupe_key)
  values (p_kind, p_severity, p_user_id, p_operation_id, p_payment_id, coalesce(p_blocks_account, false), coalesce(p_details, '{}'::jsonb), p_dedupe_key)
  on conflict (dedupe_key) do nothing
  returning id into v_id;
  if v_id is null then
    select id into v_id from billing.incidents where dedupe_key = p_dedupe_key;
  end if;
  return v_id;
end $$;

create function billing.freeze(p_user_id uuid, p_reason text) returns void
language sql security definer set search_path = '' as $$
  update billing.accounts
     set frozen = true,
         frozen_reason = coalesce(frozen_reason, left(p_reason, 500)),
         frozen_at = coalesce(frozen_at, now()),
         updated_at = now()
   where user_id = p_user_id
$$;

create function billing.block_submissions(p_reason text, p_actor text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update billing.controls set submissions_blocked = true, reason = left(p_reason, 500), updated_by = p_actor, updated_at = now() where id = 1;
  perform billing.audit(p_actor, 'block_submissions', null, p_reason, '{}'::jsonb);
end $$;

-- Takes `p_amount` out of a reservation and spends it from the lot.
create function billing.consume_part(p_reservation_id uuid, p_lot_id uuid, p_amount bigint, p_operation_id uuid, p_actor text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_lot billing.lots;
  v_status text;
begin
  if p_amount <= 0 then return; end if;
  select * into v_lot from billing.lots where id = p_lot_id for update;
  update billing.reservation_lots set consumed = consumed + p_amount where reservation_id = p_reservation_id and lot_id = p_lot_id;
  update billing.lots set reserved = reserved - p_amount, unspent = unspent - p_amount, consumed = consumed + p_amount where id = p_lot_id;
  perform billing.log(v_lot.user_id, v_lot.unit, 'consume', -p_amount, -p_amount, p_lot_id, p_operation_id, p_reservation_id, p_actor,
                      'Settled actual usage against the reservation');
  if v_lot.revoked_at is not null then
    -- Spent from a payment that was refunded or charged back: this usage is unfunded.
    select p.status into v_status from billing.payments p where p.id = v_lot.payment_id;
    insert into billing.shortfalls (user_id, unit, amount, cause, payment_id, operation_id)
    values (v_lot.user_id, v_lot.unit, p_amount, case when v_status = 'charged_back' then 'chargeback' else 'refund' end, v_lot.payment_id, p_operation_id);
    perform billing.freeze(v_lot.user_id, 'Credits from a reversed payment were spent; new paid work is frozen until this is resolved.');
    perform billing.raise_incident('shortfall', 'critical', v_lot.user_id, p_operation_id, v_lot.payment_id, true,
      jsonb_build_object('unit', v_lot.unit, 'amount', p_amount, 'note', 'Usage settled against a lot whose payment was reversed'),
      'shortfall:settle:' || p_reservation_id::text || ':' || p_lot_id::text);
  end if;
end $$;

-- Returns `p_amount` of a reservation to its lot. Revoked lots revoke it instead;
-- lots from an earlier period keep only the current period's rollover headroom.
create function billing.release_part(p_reservation_id uuid, p_lot_id uuid, p_amount bigint, p_operation_id uuid, p_actor text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_lot billing.lots;
  v_period billing.periods;
  v_cur billing.periods;
  v_head bigint;
  v_keep bigint;
  v_expire bigint;
begin
  if p_amount <= 0 then return; end if;
  select * into v_lot from billing.lots where id = p_lot_id for update;
  update billing.reservation_lots set released = released + p_amount where reservation_id = p_reservation_id and lot_id = p_lot_id;
  update billing.lots set reserved = reserved - p_amount where id = p_lot_id;
  perform billing.log(v_lot.user_id, v_lot.unit, 'release', 0, -p_amount, p_lot_id, p_operation_id, p_reservation_id, p_actor, p_reason);

  if v_lot.revoked_at is not null then
    update billing.lots set unspent = unspent - p_amount, revoked = revoked + p_amount where id = p_lot_id;
    perform billing.log(v_lot.user_id, v_lot.unit, 'revoke', -p_amount, 0, p_lot_id, p_operation_id, p_reservation_id, p_actor,
                        'Released from a reservation funded by a reversed payment');
    return;
  end if;
  if v_lot.period_id is null then
    return; -- operator adjustments are not subject to rollover
  end if;

  select * into v_period from billing.periods where id = v_lot.period_id;
  select * into v_cur from billing.periods where subscription_id = v_period.subscription_id order by seq desc limit 1 for update;
  if v_cur.id = v_period.id then
    return; -- same period: returned in full
  end if;

  -- Reserved across a renewal: keep only what the current period's rollover limit still allows.
  if v_lot.unit = 'generation' then
    v_head := v_cur.gen_rollover_limit - v_cur.gen_carried_in - v_cur.gen_released_kept;
  else
    v_head := v_cur.export_rollover_limit - v_cur.export_carried_in - v_cur.export_released_kept;
  end if;
  v_keep := least(p_amount, greatest(v_head, 0));
  v_expire := p_amount - v_keep;
  if v_keep > 0 then
    if v_lot.unit = 'generation' then
      update billing.periods set gen_released_kept = gen_released_kept + v_keep where id = v_cur.id;
    else
      update billing.periods set export_released_kept = export_released_kept + v_keep where id = v_cur.id;
    end if;
  end if;
  if v_expire > 0 then
    update billing.lots set unspent = unspent - v_expire, expired = expired + v_expire where id = p_lot_id;
    perform billing.log(v_lot.user_id, v_lot.unit, 'expire', -v_expire, 0, p_lot_id, p_operation_id, p_reservation_id, p_actor,
                        'Released after a renewal, above the rollover limit');
  end if;
end $$;

-- Consumes `p_usage` (null = release everything) from a held reservation and
-- releases the rest. Returns usage above the reservation (a cap breach), else 0.
create function billing.close_reservation(p_reservation_id uuid, p_usage bigint, p_operation_id uuid, p_actor text, p_reason text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_res billing.reservations;
  v_rl billing.reservation_lots;
  v_to_consume bigint;
  v_open bigint;
  v_take bigint;
begin
  select * into v_res from billing.reservations where id = p_reservation_id for update;
  if v_res.status <> 'held' then
    raise exception 'reservation % is already closed', p_reservation_id;
  end if;
  v_to_consume := least(coalesce(p_usage, 0), v_res.amount);
  for v_rl in select * from billing.reservation_lots where reservation_id = p_reservation_id order by seq loop
    v_open := v_rl.amount - v_rl.consumed - v_rl.released;
    v_take := least(v_open, v_to_consume);
    if v_take > 0 then
      perform billing.consume_part(p_reservation_id, v_rl.lot_id, v_take, p_operation_id, p_actor);
      v_to_consume := v_to_consume - v_take;
    end if;
    if v_open - v_take > 0 then
      perform billing.release_part(p_reservation_id, v_rl.lot_id, v_open - v_take, p_operation_id, p_actor, p_reason);
    end if;
  end loop;
  update billing.reservations r
     set consumed = s.consumed, released = s.released,
         status = case when p_usage is null then 'released' else 'settled' end,
         closed_at = now()
    from (select coalesce(sum(consumed), 0) as consumed, coalesce(sum(released), 0) as released
            from billing.reservation_lots where reservation_id = p_reservation_id) s
   where r.id = p_reservation_id;
  return greatest(coalesce(p_usage, 0) - v_res.amount, 0);
end $$;

-- Releases everything an operation holds (it never reached the provider, or was refused outright).
create function billing.release_operation(p_operation_id uuid, p_actor text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_res billing.reservations;
  v_op billing.operations;
begin
  select * into v_op from billing.operations where id = p_operation_id;
  for v_res in select * from billing.reservations where operation_id = p_operation_id and status = 'held' order by unit loop
    perform billing.close_reservation(v_res.id, null, p_operation_id, p_actor, p_reason);
    -- Never sent: nothing can have been spent at the provider.
    if v_res.unit = 'generation' and v_op.provider_job_id is null then
      perform billing.spend_return(p_operation_id, v_res.amount);
    end if;
  end loop;
  update billing.operations
     set state = 'released', detail = left(p_reason, 500), next_attempt_at = null, closed_at = now(), updated_at = now()
   where id = p_operation_id;
  perform billing.sync_project(v_op.project_ref);
end $$;

-- Cumulative reports: the job's total so far (the latest/highest). Incremental: summed.
-- A figure an operator entered after checking the provider's records (source
-- 'operator', with an actor and a reason) replaces the provider's reports.
create function billing.usage_total(p_operation_id uuid, p_unit text, out o_total bigint, out o_final boolean, out o_conflict boolean, out o_reports integer)
language plpgsql stable security definer set search_path = '' as $$
declare v_modes integer;
begin
  select r.quantity into o_total from billing.usage_reports r
   where r.operation_id = p_operation_id and r.unit = p_unit and r.source = 'operator'
   order by r.reported_at desc, r.id desc limit 1;
  if found then
    o_final := true; o_conflict := false; o_reports := 1; return;
  end if;
  select count(*), count(distinct r.mode) into o_reports, v_modes from billing.usage_reports r where r.operation_id = p_operation_id and r.unit = p_unit;
  o_conflict := v_modes > 1;
  if o_reports = 0 then
    o_total := null; o_final := false; return;
  end if;
  select case when min(r.mode) = 'cumulative' then max(r.quantity) else sum(r.quantity) end::bigint, bool_or(r.final)
    into o_total, o_final
    from billing.usage_reports r where r.operation_id = p_operation_id and r.unit = p_unit;
end $$;

create function billing.operation_json(o billing.operations) returns jsonb
language sql stable security definer set search_path = '' as $$
  select to_jsonb(o) || jsonb_build_object(
    'reservations', coalesce((
      select jsonb_agg(jsonb_build_object('unit', r.unit, 'amount', r.amount, 'consumed', r.consumed, 'released', r.released, 'status', r.status) order by r.unit)
        from billing.reservations r where r.operation_id = o.id), '[]'::jsonb))
$$;

create function billing.balance_json(p_user_id uuid, p_unit text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare t record;
begin
  select * into t from billing.totals(p_user_id, p_unit);
  return jsonb_build_object('remaining', t.remaining, 'reserved', t.reserved, 'available', t.remaining - t.reserved,
                            'shortfall', billing.open_shortfall(p_user_id, p_unit));
end $$;

-- Stops an operation for the given reason. Returns the new state.
create function billing.stop_operation(p_operation_id uuid, p_reason text, p_actor text, p_code text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare v_op billing.operations;
begin
  select * into v_op from billing.operations where id = p_operation_id for update;
  if v_op.state = 'reserved' then
    update billing.operations set stop_code = coalesce(stop_code, p_code), stop_requested_at = coalesce(stop_requested_at, now()),
           stop_reason = coalesce(stop_reason, left(p_reason, 300)) where id = v_op.id;
    perform billing.release_operation(v_op.id, p_actor, 'Stopped before submission: ' || p_reason);
    return 'released';
  elsif v_op.state = 'running' then
    update billing.operations set state = 'stopping', stop_requested_at = coalesce(stop_requested_at, now()),
           stop_reason = coalesce(stop_reason, left(p_reason, 300)), stop_code = coalesce(stop_code, p_code), updated_at = now() where id = v_op.id;
    return 'stopping';
  elsif v_op.state in ('submitting', 'submission_uncertain', 'stopping') then
    -- Applied as soon as the job is bound to a provider job (see server_billing_submission_outcome).
    update billing.operations set stop_requested_at = coalesce(stop_requested_at, now()),
           stop_reason = coalesce(stop_reason, left(p_reason, 300)), stop_code = coalesce(stop_code, p_code), updated_at = now() where id = v_op.id;
    return v_op.state;
  end if;
  return v_op.state;
end $$;

-- What a provider has committed today (UTC) across every customer (see billing.provider_spend).
create function billing.daily_committed(p_provider text) returns bigint
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(amount), 0)::bigint from billing.provider_spend
   where provider = p_provider and day = (now() at time zone 'utc')::date
$$;

-- Counts a capped-risk job's new commitment today.
create function billing.spend_add(p_operation_id uuid, p_amount bigint, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_op billing.operations;
begin
  if coalesce(p_amount, 0) <= 0 then return; end if;
  select * into v_op from billing.operations where id = p_operation_id;
  if v_op.cost_control <> 'estimate_margin' then return; end if;
  insert into billing.provider_spend (provider, operation_id, amount, reason) values (v_op.provider, v_op.id, p_amount, p_reason);
end $$;

-- Gives back part of a capped-risk job's commitment, but only what it committed today (a
-- commitment from an earlier day stays on that day; today's total never drops below what
-- today's jobs committed).
create function billing.spend_return(p_operation_id uuid, p_amount bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_op billing.operations;
  v_today bigint;
begin
  if coalesce(p_amount, 0) <= 0 then return; end if;
  select * into v_op from billing.operations where id = p_operation_id;
  if v_op.cost_control <> 'estimate_margin' then return; end if;
  v_today := coalesce((select sum(amount) from billing.provider_spend
                        where operation_id = v_op.id and day = (now() at time zone 'utc')::date), 0);
  if least(p_amount, v_today) > 0 then
    insert into billing.provider_spend (provider, operation_id, amount, reason) values (v_op.provider, v_op.id, -least(p_amount, v_today), 'returned');
  end if;
end $$;

-- Keeps a chat project's status (My projects, /admin) in step with its billing jobs.
create function billing.sync_project(p_project_ref text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_project_ref is null then return; end if;
  if exists (select 1 from billing.operations where project_ref = p_project_ref and state = 'settled' and terminal_status = 'completed') then
    update public.projects set status = 'delivered', updated_at = now(),
           credits = coalesce((select sum(r.consumed) from billing.reservations r join billing.operations o on o.id = r.operation_id
                                where o.project_ref = p_project_ref and r.unit = 'generation'), 0)::integer
     where ref = p_project_ref;
  elsif not exists (select 1 from billing.operations where project_ref = p_project_ref and state not in ('settled', 'released')) then
    update public.projects set status = 'cancelled', updated_at = now(),
           credits = coalesce((select sum(r.consumed) from billing.reservations r join billing.operations o on o.id = r.operation_id
                                where o.project_ref = p_project_ref and r.unit = 'generation'), 0)::integer
     where ref = p_project_ref;
  end if;
end $$;

-- Adds `p_amount` to an operation's held reservation for one unit, from the customer's free lots (oldest first).
create function billing.extend_reservation(p_operation_id uuid, p_user_id uuid, p_unit text, p_amount bigint, p_actor text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_res billing.reservations;
  v_left bigint := p_amount;
  v_take bigint;
  v_lot billing.lots;
  v_seq integer;
begin
  if p_amount <= 0 then return; end if;
  select * into v_res from billing.reservations where operation_id = p_operation_id and unit = p_unit for update;
  if not found then
    insert into billing.reservations (operation_id, user_id, unit, amount) values (p_operation_id, p_user_id, p_unit, p_amount) returning * into v_res;
  else
    if v_res.status <> 'held' then raise exception 'reservation % is closed', v_res.id; end if;
    update billing.reservations set amount = amount + p_amount where id = v_res.id;
  end if;
  select coalesce(max(seq), 0) into v_seq from billing.reservation_lots where reservation_id = v_res.id;
  for v_lot in
    select * from billing.lots
     where user_id = p_user_id and unit = p_unit and revoked_at is null and unspent - reserved > 0
     order by ord for update
  loop
    exit when v_left = 0;
    v_take := least(v_lot.unspent - v_lot.reserved, v_left);
    if exists (select 1 from billing.reservation_lots where reservation_id = v_res.id and lot_id = v_lot.id) then
      update billing.reservation_lots set amount = amount + v_take where reservation_id = v_res.id and lot_id = v_lot.id;
    else
      v_seq := v_seq + 1;
      insert into billing.reservation_lots (reservation_id, lot_id, seq, amount) values (v_res.id, v_lot.id, v_seq, v_take);
    end if;
    update billing.lots set reserved = reserved + v_take where id = v_lot.id;
    perform billing.log(p_user_id, p_unit, 'reserve', 0, v_take, v_lot.id, p_operation_id, v_res.id, p_actor,
                        'Set aside the provider''s estimate plus the safety margin');
    v_left := v_left - v_take;
  end loop;
  if v_left > 0 then
    raise exception 'could not reserve % % (available changed)', p_amount, p_unit;
  end if;
end $$;

-- Renewal rollover for one unit of one subscription: carries unreserved unused
-- credits up to the limit and expires the rest, oldest lots first.
create function billing.rollover(p_subscription_id uuid, p_unit text, p_limit bigint, p_actor text, out o_carried bigint, out o_expired bigint)
language plpgsql security definer set search_path = '' as $$
declare
  v_free bigint;
  v_left bigint;
  v_lot billing.lots;
  v_take bigint;
begin
  select coalesce(sum(l.unspent - l.reserved), 0) into v_free
    from billing.lots l join billing.periods p on p.id = l.period_id
   where p.subscription_id = p_subscription_id and l.unit = p_unit and l.revoked_at is null;
  o_carried := least(v_free, p_limit);
  o_expired := v_free - o_carried;
  v_left := o_expired;
  for v_lot in
    select l.* from billing.lots l join billing.periods p on p.id = l.period_id
     where p.subscription_id = p_subscription_id and l.unit = p_unit and l.revoked_at is null and l.unspent - l.reserved > 0
     order by l.ord for update of l
  loop
    exit when v_left = 0;
    v_take := least(v_lot.unspent - v_lot.reserved, v_left);
    update billing.lots set unspent = unspent - v_take, expired = expired + v_take where id = v_lot.id;
    perform billing.log(v_lot.user_id, p_unit, 'expire', -v_take, 0, v_lot.id, null, null, p_actor,
                        'Renewal: unused credits above the rollover limit expire');
    v_left := v_left - v_take;
  end loop;
end $$;

create function billing.grant_lot(p_user_id uuid, p_unit text, p_kind text, p_payment_id uuid, p_period_id uuid, p_amount bigint, p_actor text, p_reason text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if p_amount <= 0 then return null; end if;
  insert into billing.lots (user_id, unit, kind, payment_id, period_id, amount, unspent)
  values (p_user_id, p_unit, p_kind, p_payment_id, p_period_id, p_amount, p_amount)
  returning id into v_id;
  perform billing.log(p_user_id, p_unit, case when p_kind = 'upgrade' then 'upgrade_grant' when p_kind = 'adjustment' then 'adjust' else 'grant' end,
                      p_amount, 0, v_id, null, null, p_actor, p_reason);
  return v_id;
end $$;

-- ── Payment events ──────────────────────────────────────────────────────────

create function public.server_billing_record_event(p_token text, p_provider text, p_event_name text, p_dedupe_key text, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v billing.provider_events;
begin
  perform billing.assert_token(p_token);
  insert into billing.provider_events (provider, event_name, dedupe_key, payload)
  values (p_provider, p_event_name, p_dedupe_key, p_payload)
  on conflict (provider, dedupe_key) do nothing
  returning * into v;
  if v.id is null then
    select * into v from billing.provider_events where provider = p_provider and dedupe_key = p_dedupe_key;
    return jsonb_build_object('id', v.id, 'duplicate', true, 'status', v.status, 'attempts', v.attempts);
  end if;
  return jsonb_build_object('id', v.id, 'duplicate', false, 'status', v.status, 'attempts', v.attempts);
end $$;

create function public.server_billing_mark_event(p_token text, p_event_id uuid, p_status text, p_error text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform billing.assert_token(p_token);
  update billing.provider_events
     set status = p_status, attempts = attempts + 1, last_error = left(p_error, 1000),
         processed_at = case when p_status in ('processed', 'ignored') then now() else processed_at end
   where id = p_event_id;
end $$;

-- Events whose processing failed or never finished, oldest first (for the sweep).
create function public.server_billing_pending_events(p_token text, p_older_than_seconds integer, p_limit integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform billing.assert_token(p_token);
  return coalesce((select jsonb_agg(to_jsonb(e) order by e.received_at) from (
    select * from billing.provider_events
     where status in ('received', 'pending_retry') and attempts < 20
       and received_at < now() - make_interval(secs => greatest(p_older_than_seconds, 0))
     order by received_at limit least(greatest(p_limit, 1), 100)
  ) e), '[]'::jsonb);
end $$;

-- ── Subscriptions and payments ──────────────────────────────────────────────

create function public.server_billing_upsert_subscription(
  p_token text, p_provider text, p_subscription_ref text, p_user_id uuid, p_customer_ref text, p_price_ref text, p_plan_id text,
  p_status text, p_current_period_end timestamptz, p_cancel_at_period_end boolean, p_ended_at timestamptz,
  p_payment_method_status text, p_provider_updated_at timestamptz
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_sub billing.subscriptions;
begin
  perform billing.assert_token(p_token);
  perform billing.lock_account(p_user_id);
  select * into v_sub from billing.subscriptions where provider = p_provider and provider_subscription_id = p_subscription_ref for update;
  if not found then
    insert into billing.subscriptions (provider, provider_subscription_id, user_id, customer_ref, price_ref, plan_id, status, current_period_end,
                                       cancel_at_period_end, ended_at, payment_method_status, provider_updated_at)
    values (p_provider, p_subscription_ref, p_user_id, p_customer_ref, p_price_ref, p_plan_id, p_status, p_current_period_end,
            coalesce(p_cancel_at_period_end, false), p_ended_at, coalesce(p_payment_method_status, 'unknown'), p_provider_updated_at)
    returning * into v_sub;
    -- A second live subscription on one account may mean the customer was charged twice: the caller raises an incident.
    return jsonb_build_object('ok', true, 'applied', true, 'created', true, 'subscription_id', v_sub.id, 'paid_before', false,
      'other_live', (select count(*) from billing.subscriptions o
                      where o.user_id = p_user_id and o.id <> v_sub.id and o.status in ('trialing', 'active', 'past_due', 'unpaid', 'paused')));
  end if;
  if v_sub.user_id <> p_user_id then
    return jsonb_build_object('ok', false, 'code', 'owner_mismatch', 'subscription_id', v_sub.id);
  end if;
  if p_provider_updated_at < v_sub.provider_updated_at then
    -- An older notification arriving late never overwrites a newer state.
    return jsonb_build_object('ok', true, 'applied', false, 'reason', 'stale', 'subscription_id', v_sub.id);
  end if;
  -- A new period or status never grants anything: only a confirmed payment does.
  update billing.subscriptions
     set customer_ref = coalesce(p_customer_ref, customer_ref), price_ref = p_price_ref, plan_id = p_plan_id, status = p_status,
         current_period_end = p_current_period_end, cancel_at_period_end = coalesce(p_cancel_at_period_end, false), ended_at = p_ended_at,
         payment_method_status = case when p_payment_method_status is null or p_payment_method_status = 'unknown' then payment_method_status else p_payment_method_status end,
         provider_updated_at = p_provider_updated_at, updated_at = now()
   where id = v_sub.id;
  return jsonb_build_object('ok', true, 'applied', true, 'created', false, 'subscription_id', v_sub.id,
                            'paid_before', exists (select 1 from billing.payments where subscription_id = v_sub.id));
end $$;

-- A failed payment attempt: recorded once per attempt, never grants anything.
create function public.server_billing_record_payment_failure(
  p_token text, p_provider text, p_payment_ref text, p_subscription_ref text, p_attempt integer, p_reason text,
  p_amount_cents bigint, p_currency text, p_failure_code text, p_next_retry_at timestamptz, p_final boolean, p_occurred_at timestamptz
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_sub billing.subscriptions;
  v_id uuid;
begin
  perform billing.assert_token(p_token);
  select * into v_sub from billing.subscriptions where provider = p_provider and provider_subscription_id = p_subscription_ref;
  if not found then return jsonb_build_object('ok', false, 'code', 'unknown_subscription', 'retry', true); end if;
  perform billing.lock_account(v_sub.user_id);
  insert into billing.payment_failures (provider, provider_payment_id, attempt, subscription_id, user_id, reason, amount_cents, currency,
                                        failure_code, next_retry_at, final, occurred_at)
  values (p_provider, p_payment_ref, greatest(coalesce(p_attempt, 1), 1), v_sub.id, v_sub.user_id, p_reason, p_amount_cents, upper(p_currency),
          left(p_failure_code, 80), p_next_retry_at, coalesce(p_final, false), p_occurred_at)
  on conflict (provider, provider_payment_id, attempt) do nothing
  returning id into v_id;
  if v_id is null then return jsonb_build_object('ok', true, 'duplicate', true, 'user_id', v_sub.user_id); end if;
  update billing.subscriptions set last_payment_failed_at = greatest(coalesce(last_payment_failed_at, p_occurred_at), p_occurred_at), updated_at = now()
   where id = v_sub.id;
  return jsonb_build_object('ok', true, 'duplicate', false, 'user_id', v_sub.user_id);
end $$;

-- The customer updated (or lost) the payment method stored at the provider. No card data is involved.
create function public.server_billing_set_payment_method(p_token text, p_provider text, p_subscription_ref text, p_customer_ref text, p_status text, p_at timestamptz)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_known boolean;
  v_changed jsonb;
begin
  perform billing.assert_token(p_token);
  if p_status not in ('present', 'missing') then raise exception 'invalid status' using errcode = '22023'; end if;
  if p_at is null then raise exception 'a time is required' using errcode = '22023'; end if;
  select exists (select 1 from billing.subscriptions
                  where provider = p_provider
                    and ((p_subscription_ref is not null and provider_subscription_id = p_subscription_ref)
                      or (p_subscription_ref is null and p_customer_ref is not null and customer_ref = p_customer_ref))) into v_known;
  with u as (
    update billing.subscriptions
       set payment_method_status = p_status, payment_method_updated_at = p_at, updated_at = now()
     where provider = p_provider
       and ((p_subscription_ref is not null and provider_subscription_id = p_subscription_ref)
         or (p_subscription_ref is null and p_customer_ref is not null and customer_ref = p_customer_ref))
       and (payment_method_updated_at is null or payment_method_updated_at <= p_at)
    returning user_id, provider_subscription_id, plan_id, status, cancel_at_period_end
  )
  select coalesce(jsonb_agg(jsonb_build_object('user_id', u.user_id, 'ref', u.provider_subscription_id, 'plan_id', u.plan_id,
                                               'status', u.status, 'cancel_at_period_end', u.cancel_at_period_end)), '[]'::jsonb)
    into v_changed from u;
  return jsonb_build_object('ok', true, 'known', v_known, 'updated', jsonb_array_length(v_changed), 'subscriptions', v_changed);
end $$;

-- A payment disputed with the customer's bank (chargeback in progress). Opened: new paid work is
-- frozen and a person reviews it. Won: noted for the person, who lifts the freeze. Lost is a
-- reversal: server_billing_reverse_payment with kind 'chargeback'.
create function public.server_billing_payment_dispute(p_token text, p_provider text, p_payment_ref text, p_status text, p_amount_cents bigint, p_actor text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_pay billing.payments;
  v_id uuid;
begin
  perform billing.assert_token(p_token);
  if p_status not in ('opened', 'won') then raise exception 'invalid dispute status' using errcode = '22023'; end if;
  select * into v_pay from billing.payments where provider = p_provider and provider_payment_id = p_payment_ref;
  if not found then return jsonb_build_object('ok', false, 'code', 'unknown_payment', 'retry', true); end if;
  perform billing.lock_account(v_pay.user_id);
  if p_status = 'opened' then
    perform billing.freeze(v_pay.user_id, 'A payment is disputed with the bank; new paid work is frozen until it is settled.');
    v_id := billing.raise_incident('payment_disputed', 'critical', v_pay.user_id, null, v_pay.id, true,
      jsonb_build_object('payment', p_payment_ref, 'amount_cents', p_amount_cents, 'paid_cents', v_pay.amount_cents,
                         'note', 'The customer disputed this payment with their bank. If the dispute is lost, its unused credits are revoked automatically.'),
      'dispute:' || v_pay.id::text);
  else
    v_id := billing.raise_incident('payment_disputed', 'warning', v_pay.user_id, null, v_pay.id, false,
      jsonb_build_object('payment', p_payment_ref, 'note', 'The dispute was decided in your favour. Resolve the dispute incident and unfreeze the account if nothing else is open.'),
      'dispute_won:' || v_pay.id::text);
  end if;
  perform billing.audit(p_actor, 'dispute_' || p_status, v_pay.id::text, 'Payment dispute ' || p_status || ' at the payment provider',
                        jsonb_build_object('amount_cents', p_amount_cents));
  return jsonb_build_object('ok', true, 'user_id', v_pay.user_id, 'incident_id', v_id);
end $$;

-- Claims a customer notification so it is sent once. A failed send can be claimed again.
create function public.server_billing_claim_notification(p_token text, p_user_id uuid, p_kind text, p_dedupe_key text, p_details jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v billing.notifications;
  v_email text;
begin
  perform billing.assert_token(p_token);
  perform billing.lock_account(p_user_id);
  insert into billing.notifications (user_id, kind, dedupe_key, details)
  values (p_user_id, p_kind, p_dedupe_key, coalesce(p_details, '{}'::jsonb))
  on conflict (dedupe_key) do update set status = 'sending', attempts = billing.notifications.attempts + 1, updated_at = now()
    where billing.notifications.status = 'failed'
  returning * into v;
  if v.id is null then return jsonb_build_object('claimed', false); end if;
  select email into v_email from public.profiles where id = p_user_id;
  return jsonb_build_object('claimed', true, 'id', v.id, 'email', v_email);
end $$;

create function public.server_billing_finish_notification(p_token text, p_notification_id uuid, p_sent boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform billing.assert_token(p_token);
  update billing.notifications set status = case when p_sent then 'sent' else 'failed' end, updated_at = now()
   where id = p_notification_id and status = 'sending';
end $$;

-- Subscriptions renewing soon, for Era's own renewal reminders (sent whatever the provider does).
create function public.server_billing_renewals_due(p_token text, p_within_hours integer, p_limit integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform billing.assert_token(p_token);
  return coalesce((select jsonb_agg(jsonb_build_object('user_id', s.user_id, 'provider', s.provider, 'ref', s.provider_subscription_id,
                                                       'plan_id', s.plan_id, 'current_period_end', s.current_period_end))
    from (select * from billing.subscriptions
           where status in ('active', 'trialing') and not cancel_at_period_end and current_period_end is not null
             and current_period_end > now() and current_period_end <= now() + make_interval(hours => greatest(p_within_hours, 1))
           order by current_period_end limit least(greatest(p_limit, 1), 200)) s), '[]'::jsonb);
end $$;

-- Applies one verified paid invoice exactly once.
--   p_plan: {"id", "generation", "export", "generation_rollover", "export_rollover"} from
--   trusted server configuration (never from the customer or the payment provider).
create function public.server_billing_apply_payment(
  p_token text, p_provider text, p_payment_ref text, p_subscription_ref text, p_user_id uuid, p_kind text,
  p_plan jsonb, p_amount_cents bigint, p_currency text, p_test_mode boolean, p_paid_at timestamptz, p_actor text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_sub billing.subscriptions;
  v_pay billing.payments;
  v_prev billing.periods;
  v_period billing.periods;
  v_change billing.plan_changes;
  v_plan text := p_plan->>'id';
  v_gen bigint := (p_plan->>'generation')::bigint;
  v_exp bigint := (p_plan->>'export')::bigint;
  v_glim bigint := (p_plan->>'generation_rollover')::bigint;
  v_elim bigint := (p_plan->>'export_rollover')::bigint;
  v_carry_gen bigint := 0;
  v_expire_gen bigint := 0;
  v_carry_exp bigint := 0;
  v_expire_exp bigint := 0;
  v_dgen bigint;
  v_dexp bigint;
begin
  perform billing.assert_token(p_token);
  if v_plan is null or v_gen is null or v_exp is null or v_glim is null or v_elim is null
     or v_gen < 0 or v_exp < 0 or v_glim < 0 or v_elim < 0 then
    raise exception 'plan terms are incomplete' using errcode = '22023';
  end if;
  if p_kind not in ('initial', 'renewal', 'upgrade') then raise exception 'invalid payment kind' using errcode = '22023'; end if;
  if p_amount_cents is null or p_amount_cents < 0 or p_paid_at is null then raise exception 'invalid payment' using errcode = '22023'; end if;
  perform billing.lock_account(p_user_id);

  select * into v_pay from billing.payments where provider = p_provider and provider_payment_id = p_payment_ref;
  if found then
    if v_pay.user_id <> p_user_id then raise exception 'payment belongs to another account' using errcode = '42501'; end if;
    return jsonb_build_object('ok', true, 'duplicate', true, 'payment_id', v_pay.id);
  end if;

  select * into v_sub from billing.subscriptions where provider = p_provider and provider_subscription_id = p_subscription_ref for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'unknown_subscription', 'retry', true);
  end if;
  if v_sub.user_id <> p_user_id then
    return jsonb_build_object('ok', false, 'code', 'owner_mismatch');
  end if;
  select * into v_prev from billing.periods where subscription_id = v_sub.id order by seq desc limit 1 for update;

  if p_kind = 'initial' then
    if v_prev.id is not null then return jsonb_build_object('ok', false, 'code', 'unexpected_initial'); end if;
  else
    if v_prev.id is null then
      return jsonb_build_object('ok', false, 'code', 'missing_previous_period', 'retry', true);
    end if;
    if p_paid_at <= v_prev.starts_at then
      return jsonb_build_object('ok', false, 'code', 'out_of_order');
    end if;
  end if;
  if p_kind = 'upgrade' then
    if p_amount_cents <= 0 then return jsonb_build_object('ok', false, 'code', 'unpaid_upgrade'); end if;
    select * into v_change from billing.plan_changes
     where subscription_id = v_sub.id and status = 'requested' and created_at <= p_paid_at + interval '10 minutes'
     order by created_at desc limit 1 for update;
    if not found then return jsonb_build_object('ok', false, 'code', 'plan_change_unmatched'); end if;
    if v_change.to_plan_id <> v_plan then return jsonb_build_object('ok', false, 'code', 'plan_change_mismatch'); end if;
  end if;

  insert into billing.payments (provider, provider_payment_id, user_id, subscription_id, kind, plan_id, amount_cents, currency, test_mode, paid_at)
  values (p_provider, p_payment_ref, p_user_id, v_sub.id, p_kind, v_plan, p_amount_cents, upper(p_currency), coalesce(p_test_mode, false), p_paid_at)
  returning * into v_pay;

  if p_kind = 'upgrade' then
    v_dgen := greatest(v_gen - v_prev.gen_level, 0);
    v_dexp := greatest(v_exp - v_prev.export_level, 0);
    update billing.periods set gen_level = greatest(gen_level, v_gen), export_level = greatest(export_level, v_exp) where id = v_prev.id;
    perform billing.grant_lot(p_user_id, 'generation', 'upgrade', v_pay.id, v_prev.id, v_dgen, p_actor, 'Upgrade to ' || v_plan || ': difference above this period''s level');
    perform billing.grant_lot(p_user_id, 'export', 'upgrade', v_pay.id, v_prev.id, v_dexp, p_actor, 'Upgrade to ' || v_plan || ': difference above this period''s level');
    update billing.plan_changes set status = 'applied', payment_id = v_pay.id, updated_at = now() where id = v_change.id;
    update billing.plan_changes set status = 'superseded', updated_at = now()
     where subscription_id = v_sub.id and status = 'requested' and id <> v_change.id;
    return jsonb_build_object('ok', true, 'duplicate', false, 'payment_id', v_pay.id, 'kind', p_kind,
                              'granted', jsonb_build_object('generation', v_dgen, 'export', v_dexp));
  end if;

  if p_kind = 'renewal' then
    select r.o_carried, r.o_expired into v_carry_gen, v_expire_gen from billing.rollover(v_sub.id, 'generation', v_glim, p_actor) r;
    select r.o_carried, r.o_expired into v_carry_exp, v_expire_exp from billing.rollover(v_sub.id, 'export', v_elim, p_actor) r;
  end if;
  insert into billing.periods (user_id, subscription_id, seq, payment_id, plan_id, starts_at, gen_allowance, export_allowance,
                               gen_rollover_limit, export_rollover_limit, gen_carried_in, export_carried_in, gen_level, export_level)
  values (p_user_id, v_sub.id, coalesce(v_prev.seq, 0) + 1, v_pay.id, v_plan, p_paid_at, v_gen, v_exp,
          v_glim, v_elim, v_carry_gen, v_carry_exp, v_gen, v_exp)
  returning * into v_period;
  perform billing.grant_lot(p_user_id, 'generation', 'plan', v_pay.id, v_period.id, v_gen, p_actor, 'Plan ' || v_plan || ' allowance, ' || p_kind || ' payment');
  perform billing.grant_lot(p_user_id, 'export', 'plan', v_pay.id, v_period.id, v_exp, p_actor, 'Plan ' || v_plan || ' allowance, ' || p_kind || ' payment');
  return jsonb_build_object('ok', true, 'duplicate', false, 'payment_id', v_pay.id, 'kind', p_kind, 'period', v_period.seq,
    'granted', jsonb_build_object('generation', v_gen, 'export', v_exp),
    'carried', jsonb_build_object('generation', v_carry_gen, 'export', v_carry_exp),
    'expired', jsonb_build_object('generation', v_expire_gen, 'export', v_expire_exp));
end $$;

-- Reverses a payment. Full refund / chargeback: revoke its unreserved unused credits,
-- stop work it funds, and record already-spent credits as a shortfall (freezes the
-- account). Partial refund: no automatic revocation policy is configured, so the
-- account is frozen and an incident asks a person to decide.
create function public.server_billing_reverse_payment(
  p_token text, p_provider text, p_payment_ref text, p_kind text, p_refunded_cents bigint, p_actor text, p_reason text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_pay billing.payments;
  v_lot billing.lots;
  v_op billing.operations;
  v_free bigint;
  v_short jsonb := jsonb_build_object('generation', 0, 'export', 0);
  v_revoked jsonb := jsonb_build_object('generation', 0, 'export', 0);
  v_stops jsonb := '[]'::jsonb;
  v_state text;
  v_any_short boolean := false;
begin
  perform billing.assert_token(p_token);
  perform billing.assert_actor(p_actor, p_reason);
  if p_kind not in ('refund', 'chargeback', 'partial_refund') then raise exception 'invalid reversal kind' using errcode = '22023'; end if;
  select * into v_pay from billing.payments where provider = p_provider and provider_payment_id = p_payment_ref;
  if not found then return jsonb_build_object('ok', false, 'code', 'unknown_payment', 'retry', true); end if;
  perform billing.lock_account(v_pay.user_id);
  select * into v_pay from billing.payments where id = v_pay.id for update;

  if v_pay.status in ('refunded', 'charged_back') then
    return jsonb_build_object('ok', true, 'duplicate', true, 'status', v_pay.status);
  end if;

  if p_kind = 'partial_refund' then
    if p_refunded_cents is null or p_refunded_cents <= 0 then raise exception 'refunded amount required' using errcode = '22023'; end if;
    if p_refunded_cents <= v_pay.refunded_cents then
      return jsonb_build_object('ok', true, 'duplicate', true, 'status', v_pay.status);
    end if;
    update billing.payments set status = 'partially_refunded', refunded_cents = p_refunded_cents where id = v_pay.id;
    perform billing.freeze(v_pay.user_id, 'A partial refund is waiting for review; new paid work is frozen.');
    perform billing.raise_incident('partial_refund_review', 'critical', v_pay.user_id, null, v_pay.id, true,
      jsonb_build_object('refunded_cents', p_refunded_cents, 'amount_cents', v_pay.amount_cents, 'reason', p_reason),
      'partial_refund:' || v_pay.id::text || ':' || p_refunded_cents::text);
    perform billing.audit(p_actor, 'partial_refund', v_pay.id::text, p_reason, jsonb_build_object('refunded_cents', p_refunded_cents));
    return jsonb_build_object('ok', true, 'duplicate', false, 'action', 'review', 'status', 'partially_refunded');
  end if;

  update billing.payments
     set status = case when p_kind = 'chargeback' then 'charged_back' else 'refunded' end,
         refunded_cents = case when p_kind = 'refund' then greatest(refunded_cents, coalesce(p_refunded_cents, amount_cents)) else refunded_cents end
   where id = v_pay.id;

  for v_lot in select * from billing.lots where payment_id = v_pay.id order by ord for update loop
    update billing.lots set revoked_at = now() where id = v_lot.id;
    v_free := v_lot.unspent - v_lot.reserved;
    if v_free > 0 then
      update billing.lots set unspent = unspent - v_free, revoked = revoked + v_free where id = v_lot.id;
      perform billing.log(v_lot.user_id, v_lot.unit, 'revoke', -v_free, 0, v_lot.id, null, null, p_actor,
                          'Payment ' || p_kind || ': unused credits revoked');
      v_revoked := jsonb_set(v_revoked, array[v_lot.unit], to_jsonb((v_revoked->>v_lot.unit)::bigint + v_free));
    end if;
    if v_lot.consumed > 0 then
      insert into billing.shortfalls (user_id, unit, amount, cause, payment_id)
      values (v_lot.user_id, v_lot.unit, v_lot.consumed, case when p_kind = 'chargeback' then 'chargeback' else 'refund' end, v_pay.id);
      v_short := jsonb_set(v_short, array[v_lot.unit], to_jsonb((v_short->>v_lot.unit)::bigint + v_lot.consumed));
      v_any_short := true;
    end if;
  end loop;

  -- Work funded by the reversed payment: stop it (cancellation is requested where the provider supports it).
  for v_op in
    select distinct o.* from billing.operations o
      join billing.reservations r on r.operation_id = o.id and r.status = 'held'
      join billing.reservation_lots rl on rl.reservation_id = r.id
      join billing.lots l on l.id = rl.lot_id
     where l.payment_id = v_pay.id and o.state in ('reserved', 'submitting', 'submission_uncertain', 'running', 'stopping')
  loop
    v_state := billing.stop_operation(v_op.id, 'its funding payment was reversed', p_actor, 'funding_reversed');
    v_stops := v_stops || jsonb_build_object('operation_id', v_op.id, 'state', v_state);
  end loop;

  if v_any_short then
    perform billing.freeze(v_pay.user_id, 'Credits from a reversed payment were already spent; new paid work is frozen until this is resolved.');
    perform billing.raise_incident('shortfall', 'critical', v_pay.user_id, null, v_pay.id, true,
      jsonb_build_object('shortfall', v_short, 'kind', p_kind, 'reason', p_reason), 'shortfall:payment:' || v_pay.id::text);
  end if;
  if v_pay.kind = 'upgrade' then
    perform billing.raise_incident('upgrade_refunded', 'warning', v_pay.user_id, null, v_pay.id, false,
      jsonb_build_object('note', 'The period keeps its raised level, so a repeat upgrade grants nothing until a person adjusts it.'),
      'upgrade_refunded:' || v_pay.id::text);
  end if;
  perform billing.audit(p_actor, p_kind, v_pay.id::text, p_reason, jsonb_build_object('revoked', v_revoked, 'shortfall', v_short));
  return jsonb_build_object('ok', true, 'duplicate', false, 'revoked', v_revoked, 'shortfall', v_short, 'stopping', v_stops);
end $$;

-- What Era knows about a subscription, for deciding what a payment grants.
create function public.server_billing_subscription_context(p_token text, p_provider text, p_subscription_ref text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_sub billing.subscriptions;
  v_change billing.plan_changes;
begin
  perform billing.assert_token(p_token);
  select * into v_sub from billing.subscriptions where provider = p_provider and provider_subscription_id = p_subscription_ref;
  if not found then return null; end if;
  select * into v_change from billing.plan_changes where subscription_id = v_sub.id and status = 'requested' order by created_at desc limit 1;
  return jsonb_build_object('user_id', v_sub.user_id, 'price_ref', v_sub.price_ref, 'customer_ref', v_sub.customer_ref, 'plan_id', v_sub.plan_id,
                            'status', v_sub.status, 'cancel_at_period_end', v_sub.cancel_at_period_end, 'current_period_end', v_sub.current_period_end,
                            'pending_change_plan_id', v_change.to_plan_id);
end $$;

create function public.server_billing_request_plan_change(p_token text, p_user_id uuid, p_provider text, p_subscription_ref text, p_to_plan_id text, p_actor text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_sub billing.subscriptions;
  v_change billing.plan_changes;
begin
  perform billing.assert_token(p_token);
  perform billing.lock_account(p_user_id);
  select * into v_sub from billing.subscriptions where provider = p_provider and provider_subscription_id = p_subscription_ref for update;
  if not found or v_sub.user_id <> p_user_id then return jsonb_build_object('ok', false, 'code', 'subscription_not_found'); end if;
  update billing.plan_changes set status = 'superseded', updated_at = now() where subscription_id = v_sub.id and status = 'requested';
  insert into billing.plan_changes (user_id, subscription_id, from_plan_id, to_plan_id, requested_by)
  values (p_user_id, v_sub.id, v_sub.plan_id, p_to_plan_id, p_actor)
  returning * into v_change;
  return jsonb_build_object('ok', true, 'change_id', v_change.id, 'from_plan_id', v_sub.plan_id);
end $$;

create function public.server_billing_fail_plan_change(p_token text, p_change_id uuid, p_detail text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform billing.assert_token(p_token);
  update billing.plan_changes set status = 'failed', detail = left(p_detail, 500), updated_at = now()
   where id = p_change_id and status = 'requested';
end $$;

-- ── Operations: reserve → submit → follow → settle ──────────────────────────

-- p_daily_limit: the most this provider may commit per UTC day across every customer (estimate_margin
-- providers; null = no daily limit). p_new_project: create the chat's project with the operation, in
-- the same transaction, only if the operation is opened ({ title, prompt, aspect, duration_seconds }).
create function public.server_billing_open_operation(
  p_token text, p_user_id uuid, p_client_request_id text, p_project_ref text, p_parent_operation_id uuid,
  p_kind text, p_provider text, p_cost_control text, p_max_generation bigint, p_max_export bigint, p_request jsonb, p_actor text,
  p_daily_limit bigint default null, p_margin_percent integer default null, p_new_project jsonb default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_acct billing.accounts;
  v_op billing.operations;
  v_active uuid;
  v_controls billing.controls;
  v_gen record;
  v_exp record;
  v_unit text;
  v_need bigint;
  v_left bigint;
  v_take bigint;
  v_seq integer;
  v_res uuid;
  v_lot billing.lots;
begin
  perform billing.assert_token(p_token);
  if p_cost_control is null or p_cost_control not in ('provider_cap', 'guaranteed_max', 'estimate_margin') then
    raise exception 'no enforceable maximum cost' using errcode = '22023';
  end if;
  if p_cost_control = 'estimate_margin' and (p_daily_limit is null or p_daily_limit <= 0 or p_margin_percent is null) then
    raise exception 'a capped-risk job needs a daily limit and a safety margin' using errcode = '22023';
  end if;
  if p_max_generation is null or p_max_export is null or p_max_generation < 0 or p_max_export < 0 or p_max_generation + p_max_export = 0 then
    raise exception 'invalid maximum cost' using errcode = '22023';
  end if;
  v_acct := billing.lock_account(p_user_id);

  select * into v_op from billing.operations where user_id = p_user_id and client_request_id = p_client_request_id;
  if found then
    return jsonb_build_object('ok', true, 'duplicate', true, 'operation', billing.operation_json(v_op));
  end if;

  select * into v_controls from billing.controls where id = 1;
  if v_controls.submissions_blocked then
    return jsonb_build_object('ok', false, 'code', 'submissions_blocked', 'reason', v_controls.reason);
  end if;
  if v_acct.frozen then
    return jsonb_build_object('ok', false, 'code', 'account_frozen', 'reason', v_acct.frozen_reason);
  end if;
  if exists (select 1 from billing.shortfalls where user_id = p_user_id and status = 'open') then
    return jsonb_build_object('ok', false, 'code', 'shortfall_open');
  end if;
  select id into v_active from billing.operations
   where user_id = p_user_id and state in ('reserved', 'submitting', 'submission_uncertain', 'running', 'stopping') limit 1;
  if v_active is not null then
    return jsonb_build_object('ok', false, 'code', 'active_job', 'operation_id', v_active);
  end if;
  if p_project_ref is not null and not exists (
    select 1 from public.projects where ref = p_project_ref and user_id = p_user_id and deleted_at is null
  ) and (p_new_project is null or exists (select 1 from public.projects where ref = p_project_ref)) then
    return jsonb_build_object('ok', false, 'code', 'project_not_found');
  end if;
  if p_parent_operation_id is not null and not exists (
    select 1 from billing.operations where id = p_parent_operation_id and user_id = p_user_id and project_ref is not distinct from p_project_ref
  ) then
    return jsonb_build_object('ok', false, 'code', 'parent_not_found');
  end if;

  select * into v_gen from billing.totals(p_user_id, 'generation');
  select * into v_exp from billing.totals(p_user_id, 'export');
  if v_gen.remaining - v_gen.reserved < p_max_generation or v_exp.remaining - v_exp.reserved < p_max_export then
    return jsonb_build_object('ok', false, 'code', 'insufficient_allowance',
      'generation', jsonb_build_object('available', v_gen.remaining - v_gen.reserved, 'required', p_max_generation),
      'export', jsonb_build_object('available', v_exp.remaining - v_exp.reserved, 'required', p_max_export));
  end if;
  if p_daily_limit is not null then
    -- Serialises every customer's jobs for the daily limit (the controls row is the global lock).
    perform 1 from billing.controls where id = 1 for update;
    if billing.daily_committed(p_provider) + p_max_generation > p_daily_limit then
      return jsonb_build_object('ok', false, 'code', 'daily_limit', 'limit', p_daily_limit, 'committed', billing.daily_committed(p_provider));
    end if;
  end if;

  if p_new_project is not null and p_project_ref is not null and not exists (select 1 from public.projects where ref = p_project_ref) then
    insert into public.projects (ref, user_id, mode, title, prompt, aspect, duration_seconds, credits, priority, status)
    values (p_project_ref, p_user_id, 'generate', left(coalesce(p_new_project->>'title', 'Video'), 140), left(coalesce(p_new_project->>'prompt', ''), 4000),
            coalesce(p_new_project->>'aspect', '9:16'), greatest(1, coalesce((p_new_project->>'duration_seconds')::integer, 15)), 0, false, 'in_production');
  end if;

  insert into billing.operations (user_id, client_request_id, project_ref, parent_operation_id, kind, provider, cost_control,
                                  max_generation, max_export, request, state, next_attempt_at, margin_percent)
  values (p_user_id, p_client_request_id, p_project_ref, p_parent_operation_id, p_kind, p_provider, p_cost_control,
          p_max_generation, p_max_export, coalesce(p_request, '{}'::jsonb), 'reserved', now(), p_margin_percent)
  returning * into v_op;

  foreach v_unit in array array['generation', 'export'] loop
    v_need := case when v_unit = 'generation' then p_max_generation else p_max_export end;
    continue when v_need = 0;
    insert into billing.reservations (operation_id, user_id, unit, amount) values (v_op.id, p_user_id, v_unit, v_need) returning id into v_res;
    v_left := v_need;
    v_seq := 0;
    for v_lot in
      select * from billing.lots
       where user_id = p_user_id and unit = v_unit and revoked_at is null and unspent - reserved > 0
       order by ord for update
    loop
      exit when v_left = 0;
      v_take := least(v_lot.unspent - v_lot.reserved, v_left);
      v_seq := v_seq + 1;
      insert into billing.reservation_lots (reservation_id, lot_id, seq, amount) values (v_res, v_lot.id, v_seq, v_take);
      update billing.lots set reserved = reserved + v_take where id = v_lot.id;
      perform billing.log(p_user_id, v_unit, 'reserve', 0, v_take, v_lot.id, v_op.id, v_res, p_actor,
                          'Reserved the enforceable maximum cost before submission');
      v_left := v_left - v_take;
    end loop;
    if v_left > 0 then
      raise exception 'could not reserve % % (available changed)', v_need, v_unit;
    end if;
  end loop;
  perform billing.spend_add(v_op.id, p_max_generation, 'set_aside');

  return jsonb_build_object('ok', true, 'duplicate', false, 'operation', billing.operation_json(v_op));
end $$;

-- Claims a reserved operation for sending. Re-checks everything that may have
-- changed since it was reserved; if it may no longer be sent it is released.
create function public.server_billing_begin_submit(p_token text, p_operation_id uuid, p_actor text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_op billing.operations;
  v_acct billing.accounts;
  v_controls billing.controls;
begin
  perform billing.assert_token(p_token);
  select * into v_op from billing.operations where id = p_operation_id;
  if not found then return jsonb_build_object('ok', false, 'code', 'not_found'); end if;
  v_acct := billing.lock_account(v_op.user_id);
  select * into v_op from billing.operations where id = p_operation_id for update;
  if v_op.state <> 'reserved' then
    return jsonb_build_object('ok', false, 'code', 'not_claimable', 'state', v_op.state);
  end if;
  select * into v_controls from billing.controls where id = 1;
  if v_controls.submissions_blocked then
    perform billing.release_operation(v_op.id, p_actor, 'Not sent: submissions are blocked');
    return jsonb_build_object('ok', false, 'code', 'submissions_blocked', 'state', 'released');
  end if;
  if v_acct.frozen then
    perform billing.release_operation(v_op.id, p_actor, 'Not sent: the account is frozen');
    return jsonb_build_object('ok', false, 'code', 'account_frozen', 'state', 'released');
  end if;
  if v_op.stop_requested_at is not null then
    perform billing.release_operation(v_op.id, p_actor, 'Not sent: stopped before submission');
    return jsonb_build_object('ok', false, 'code', 'stopped', 'state', 'released');
  end if;
  if exists (
    select 1 from billing.reservations r join billing.reservation_lots rl on rl.reservation_id = r.id
      join billing.lots l on l.id = rl.lot_id
     where r.operation_id = v_op.id and l.revoked_at is not null
  ) then
    perform billing.release_operation(v_op.id, p_actor, 'Not sent: its funding payment was reversed');
    return jsonb_build_object('ok', false, 'code', 'funding_revoked', 'state', 'released');
  end if;
  update billing.operations set state = 'submitting', attempts = attempts + 1, next_attempt_at = null, updated_at = now()
   where id = v_op.id returning * into v_op;
  return jsonb_build_object('ok', true, 'operation', billing.operation_json(v_op));
end $$;

-- Records what happened when Era sent the request:
--   accepted      the provider returned a job id (bound to this operation)
--   rejected      the provider clearly refused and accepted nothing → full release
--   retry_later   the provider clearly refused for now (busy / rate limited) → back to reserved
--   uncertain     unknown whether the provider received it → reservation kept, never re-sent
--
-- For a capped-risk (estimate_margin) job, 'accepted' also records the provider's estimate and
-- raises the set-aside in the same transaction (billing.true_up), so a job can never be bound
-- and left running with only the floor set aside. 'true_up' in the reply says whether the
-- caller must cancel the job at the provider.
create function public.server_billing_submission_outcome(
  p_token text, p_operation_id uuid, p_outcome text, p_provider_job_id text, p_retry_at timestamptz, p_detail text, p_actor text,
  p_max_generation bigint default null, p_max_export bigint default null, p_estimate jsonb default null,
  p_balance_before bigint default null, p_daily_limit bigint default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_op billing.operations;
  v_dup boolean := false;
  v_tu jsonb := null;
  v_state text;
begin
  perform billing.assert_token(p_token);
  select * into v_op from billing.operations where id = p_operation_id;
  if not found then return jsonb_build_object('ok', false, 'code', 'not_found'); end if;
  perform billing.lock_account(v_op.user_id);
  select * into v_op from billing.operations where id = p_operation_id for update;

  if p_outcome = 'accepted' then
    if p_provider_job_id is null then raise exception 'provider job id required' using errcode = '22023'; end if;
    if v_op.provider_job_id = p_provider_job_id then
      v_dup := true;
    elsif v_op.state not in ('submitting', 'submission_uncertain') then
      return jsonb_build_object('ok', false, 'code', 'invalid_state', 'state', v_op.state);
    else
      update billing.operations
         set state = case when stop_requested_at is not null then 'stopping' else 'running' end,
             provider_job_id = p_provider_job_id, submitted_at = coalesce(submitted_at, now()),
             detail = left(p_detail, 500), updated_at = now()
       where id = v_op.id returning * into v_op;
      update billing.incidents set status = 'resolved', resolved_by = p_actor, resolved_reason = 'Bound to the provider job', resolved_at = now()
       where operation_id = v_op.id and kind = 'uncertain_submission' and status = 'open';
    end if;
    if v_op.cost_control = 'estimate_margin' and v_op.provider_estimate is null and v_op.state in ('running', 'stopping') then
      if p_estimate is null or p_max_generation is null or p_max_export is null or p_daily_limit is null then
        v_state := billing.stop_operation(v_op.id, 'The provider gave no estimate, so nothing more could be set aside', p_actor, 'operator');
        v_tu := jsonb_build_object('ok', false, 'code', 'no_estimate', 'state', v_state, 'cancel', v_state = 'stopping');
      else
        v_tu := billing.true_up(v_op.id, p_max_generation, p_max_export, p_estimate, p_balance_before, p_daily_limit, p_actor);
      end if;
      select * into v_op from billing.operations where id = p_operation_id;
    end if;
    return jsonb_build_object('ok', true, 'duplicate', v_dup, 'true_up', v_tu, 'operation', billing.operation_json(v_op));
  end if;

  if v_op.state <> 'submitting' then
    return jsonb_build_object('ok', false, 'code', 'invalid_state', 'state', v_op.state);
  end if;
  if p_outcome = 'rejected' then
    perform billing.release_operation(v_op.id, p_actor, 'Refused by the provider: ' || coalesce(p_detail, 'no detail'));
  elsif p_outcome = 'retry_later' then
    update billing.operations set state = 'reserved', next_attempt_at = coalesce(p_retry_at, now() + interval '1 minute'),
           detail = left(p_detail, 500), updated_at = now() where id = v_op.id;
  elsif p_outcome = 'uncertain' then
    update billing.operations set state = 'submission_uncertain', detail = left(p_detail, 500), updated_at = now() where id = v_op.id;
    perform billing.raise_incident('uncertain_submission', 'critical', v_op.user_id, v_op.id, null, false,
      jsonb_build_object('detail', p_detail, 'note', 'The reservation is kept and the request is never re-sent automatically.'),
      'uncertain:' || v_op.id::text);
  else
    raise exception 'invalid outcome' using errcode = '22023';
  end if;
  select * into v_op from billing.operations where id = p_operation_id;
  return jsonb_build_object('ok', true, 'duplicate', false, 'operation', billing.operation_json(v_op));
end $$;

create function public.server_billing_record_usage(
  p_token text, p_operation_id uuid, p_unit text, p_mode text, p_source text, p_source_ref text, p_quantity bigint, p_final boolean, p_actor text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_op billing.operations;
  v_final boolean := coalesce(p_final, false);
  v_conflict text;
  v_prev_max bigint;
begin
  perform billing.assert_token(p_token);
  if p_quantity is null or p_quantity < 0 then raise exception 'invalid quantity' using errcode = '22023'; end if;
  if p_mode not in ('cumulative', 'incremental') then raise exception 'invalid mode' using errcode = '22023'; end if;
  select * into v_op from billing.operations where id = p_operation_id;
  if not found then return jsonb_build_object('ok', false, 'code', 'not_found'); end if;
  perform billing.lock_account(v_op.user_id);
  select * into v_op from billing.operations where id = p_operation_id for update;

  if exists (select 1 from billing.usage_reports where operation_id = p_operation_id and unit = p_unit and source = p_source
               and source_ref = p_source_ref and mode = p_mode and quantity = p_quantity and final = v_final) then
    return jsonb_build_object('ok', true, 'duplicate', true);
  end if;

  if v_op.state in ('settled', 'released') then
    perform billing.raise_incident('late_usage', 'critical', v_op.user_id, v_op.id, null, false,
      jsonb_build_object('unit', p_unit, 'quantity', p_quantity, 'source', p_source, 'source_ref', p_source_ref, 'state', v_op.state),
      'late:' || v_op.id::text || ':' || p_unit || ':' || p_source_ref || ':' || p_quantity::text);
    return jsonb_build_object('ok', false, 'code', 'operation_closed');
  end if;

  -- Is the report consistent with what was reported before?
  if exists (select 1 from billing.usage_reports where operation_id = p_operation_id and unit = p_unit and mode <> p_mode) then
    v_conflict := 'mixed cumulative and incremental reports';
  elsif p_mode = 'incremental' and exists (
    select 1 from billing.usage_reports where operation_id = p_operation_id and unit = p_unit and source = p_source and source_ref = p_source_ref
  ) then
    v_conflict := 'the same increment was reported with a different value';
  elsif p_mode = 'cumulative' then
    select max(quantity) into v_prev_max from billing.usage_reports where operation_id = p_operation_id and unit = p_unit;
    if v_prev_max is not null and p_quantity < v_prev_max then
      v_conflict := 'a running total went down';
    elsif exists (select 1 from billing.usage_reports where operation_id = p_operation_id and unit = p_unit and final and quantity <> p_quantity) then
      v_conflict := 'a final total changed';
    end if;
  end if;

  insert into billing.usage_reports (operation_id, unit, mode, source, source_ref, quantity, final, actor)
  values (p_operation_id, p_unit, p_mode, p_source, p_source_ref, p_quantity, v_final, p_actor);
  if v_conflict is not null then
    update billing.operations set usage_conflict = true, updated_at = now() where id = v_op.id;
    perform billing.raise_incident('conflicting_usage', 'critical', v_op.user_id, v_op.id, null, false,
      jsonb_build_object('unit', p_unit, 'source', p_source, 'source_ref', p_source_ref, 'mode', p_mode, 'quantity', p_quantity,
                         'previous_max', v_prev_max, 'problem', v_conflict),
      'conflict:' || v_op.id::text || ':' || p_unit || ':' || p_source_ref || ':' || p_quantity::text);
    return jsonb_build_object('ok', false, 'code', 'conflicting_usage', 'problem', v_conflict);
  end if;
  return jsonb_build_object('ok', true, 'duplicate', false);
end $$;

-- The provider says the job ended. Usage is settled separately (server_billing_settle).
create function public.server_billing_set_terminal(p_token text, p_operation_id uuid, p_status text, p_result jsonb, p_partial jsonb, p_actor text,
                                                   p_provider_balance bigint default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_op billing.operations;
begin
  perform billing.assert_token(p_token);
  if p_status not in ('completed', 'failed', 'canceled') then raise exception 'invalid status' using errcode = '22023'; end if;
  select * into v_op from billing.operations where id = p_operation_id;
  if not found then return jsonb_build_object('ok', false, 'code', 'not_found'); end if;
  perform billing.lock_account(v_op.user_id);
  select * into v_op from billing.operations where id = p_operation_id for update;
  if v_op.terminal_status = p_status then
    return jsonb_build_object('ok', true, 'duplicate', true, 'operation', billing.operation_json(v_op));
  end if;
  if v_op.state not in ('running', 'stopping') then
    return jsonb_build_object('ok', false, 'code', 'invalid_state', 'state', v_op.state);
  end if;
  update billing.operations
     set state = p_status, terminal_status = p_status, terminal_at = now(),
         result = coalesce(p_result, result), partial_result = coalesce(p_partial, partial_result),
         provider_balance_after = coalesce(p_provider_balance, provider_balance_after), updated_at = now()
   where id = v_op.id returning * into v_op;
  return jsonb_build_object('ok', true, 'duplicate', false, 'operation', billing.operation_json(v_op));
end $$;

-- Settles a finished operation against authoritative usage. Missing or conflicting
-- usage keeps every reservation and flags the operation for reconciliation.
create function public.server_billing_settle(p_token text, p_operation_id uuid, p_actor text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_op billing.operations;
  v_res billing.reservations;
  v_unit text;
  v_u record;
  v_excess bigint;
  v_reserved bigint;
  v_out jsonb := '{}'::jsonb;
  v_breach boolean := false;
  v_overrun boolean := false;
begin
  perform billing.assert_token(p_token);
  select * into v_op from billing.operations where id = p_operation_id;
  if not found then return jsonb_build_object('ok', false, 'code', 'not_found'); end if;
  perform billing.lock_account(v_op.user_id);
  select * into v_op from billing.operations where id = p_operation_id for update;
  if v_op.state in ('settled', 'released') then
    return jsonb_build_object('ok', true, 'duplicate', true, 'operation', billing.operation_json(v_op));
  end if;
  if v_op.state not in ('completed', 'failed', 'canceled', 'reconciling') then
    return jsonb_build_object('ok', false, 'code', 'not_terminal', 'state', v_op.state);
  end if;

  if v_op.usage_conflict then
    update billing.operations set state = 'reconciling', updated_at = now() where id = v_op.id;
    perform billing.raise_incident('conflicting_usage', 'critical', v_op.user_id, v_op.id, null, false,
      jsonb_build_object('note', 'Usage reports disagree; nothing was settled.'), 'conflict:settle:' || v_op.id::text);
    return jsonb_build_object('ok', false, 'code', 'conflicting_usage');
  end if;

  -- Every unit the job could have used must have final, consistent usage before anything is settled.
  foreach v_unit in array array['generation', 'export'] loop
    select * into v_u from billing.usage_total(v_op.id, v_unit);
    v_reserved := coalesce((select amount from billing.reservations where operation_id = v_op.id and unit = v_unit), 0);
    if v_u.o_conflict then
      update billing.operations set state = 'reconciling', updated_at = now() where id = v_op.id;
      perform billing.raise_incident('conflicting_usage', 'critical', v_op.user_id, v_op.id, null, false,
        jsonb_build_object('unit', v_unit, 'note', 'Usage reports disagree; nothing was settled.'), 'conflict:settle:' || v_op.id::text || ':' || v_unit);
      return jsonb_build_object('ok', false, 'code', 'conflicting_usage', 'unit', v_unit);
    end if;
    if v_reserved > 0 and (v_u.o_total is null or not v_u.o_final) and v_op.cost_control = 'estimate_margin'
       and v_op.terminal_status in ('failed', 'canceled') and v_u.o_reports = 0 then
      -- Capped-risk provider (Motionvid) reports no cost for failed or canceled jobs: the customer is
      -- charged nothing for this unit; whatever the provider charged is Era's cost and shows in the cross-check.
      perform billing.raise_incident('unreported_provider_usage', 'warning', v_op.user_id, v_op.id, null, false,
        jsonb_build_object('unit', v_unit, 'reserved', v_reserved, 'terminal_status', v_op.terminal_status,
                           'note', 'The provider reports no cost for failed or canceled jobs. The customer was charged nothing; any cost is Era''s and appears in the balance cross-check.'),
        'unreported:' || v_op.id::text || ':' || v_unit);
      continue;
    end if;
    if v_reserved > 0 and (v_u.o_total is null or not v_u.o_final) then
      update billing.operations set state = 'reconciling', updated_at = now() where id = v_op.id;
      perform billing.raise_incident('missing_usage', 'warning', v_op.user_id, v_op.id, null, false,
        jsonb_build_object('unit', v_unit, 'reserved', v_reserved, 'note', 'No final usage from the provider; the reservation is kept until it is reconciled.'),
        'missing:' || v_op.id::text || ':' || v_unit);
      return jsonb_build_object('ok', false, 'code', 'missing_usage', 'unit', v_unit);
    end if;
  end loop;

  foreach v_unit in array array['generation', 'export'] loop
    select * into v_u from billing.usage_total(v_op.id, v_unit);
    select * into v_res from billing.reservations where operation_id = v_op.id and unit = v_unit;
    if found then
      v_excess := billing.close_reservation(v_res.id, coalesce(v_u.o_total, 0), v_op.id, p_actor, 'Settled: released the unused part of the reservation');
      v_reserved := v_res.amount;
      -- The real cost is known: the unused part of today's commitment is given back. With no
      -- reported cost (failed or canceled), the whole set-aside stays counted.
      if v_unit = 'generation' and v_u.o_total is not null then
        perform billing.spend_return(v_op.id, v_res.amount - least(v_u.o_total, v_res.amount));
      end if;
    else
      v_excess := coalesce(v_u.o_total, 0);
      v_reserved := 0;
    end if;
    v_out := v_out || jsonb_build_object(v_unit, jsonb_build_object('reserved', v_reserved, 'used', coalesce(v_u.o_total, 0),
                                                                   'released', greatest(v_reserved - coalesce(v_u.o_total, 0), 0), 'excess', v_excess));
    if v_excess > 0 and v_op.cost_control = 'estimate_margin' then
      -- The customer pays only what was set aside. The rest is Era's cost: recorded, flagged, and
      -- every new job pauses until a person has checked it.
      v_overrun := true;
      if v_unit = 'generation' then
        update billing.operations set overrun_generation = overrun_generation + v_excess where id = v_op.id;
        perform billing.spend_add(v_op.id, v_excess, 'overrun');
      else
        update billing.operations set overrun_export = overrun_export + v_excess where id = v_op.id;
      end if;
      perform billing.raise_incident('cost_overrun', 'critical', v_op.user_id, v_op.id, null, false,
        jsonb_build_object('unit', v_unit, 'set_aside', v_reserved, 'reported', v_u.o_total, 'excess', v_excess, 'estimate', v_op.provider_estimate,
                           'note', 'The job cost more than its estimate plus the safety margin. The customer was charged only what was set aside; the excess is yours to cover or recover. New jobs are paused until you lift the stop.'),
        'cost_overrun:' || v_op.id::text || ':' || v_unit);
    elsif v_excess > 0 then
      v_breach := true;
      insert into billing.shortfalls (user_id, unit, amount, cause, operation_id) values (v_op.user_id, v_unit, v_excess, 'usage_excess', v_op.id);
      perform billing.raise_incident('cap_breach', 'critical', v_op.user_id, v_op.id, null, true,
        jsonb_build_object('unit', v_unit, 'reserved', v_reserved, 'reported', v_u.o_total, 'excess', v_excess,
                           'note', 'Reported usage exceeded the enforceable maximum. New submissions were blocked for everyone.'),
        'cap_breach:' || v_op.id::text || ':' || v_unit);
    end if;
  end loop;

  if v_breach then
    perform billing.freeze(v_op.user_id, 'Usage exceeded the reserved maximum; new paid work is frozen until this is resolved.');
    perform billing.block_submissions('Automatic stop: a provider charge exceeded its enforceable maximum (operation ' || v_op.id::text || ').', 'system:cap-breach');
  end if;
  if v_overrun then
    perform billing.block_submissions('Automatic pause: a ' || v_op.provider || ' job cost more than was set aside (operation ' || v_op.id::text || '). Check it, then lift the stop.', 'system:cost-overrun');
  end if;
  update billing.operations set state = 'settled', closed_at = now(), updated_at = now() where id = v_op.id returning * into v_op;
  update billing.incidents set status = 'resolved', resolved_by = p_actor, resolved_reason = 'Usage received and settled', resolved_at = now()
   where operation_id = v_op.id and kind = 'missing_usage' and status = 'open';
  if v_op.cost_control = 'estimate_margin' then
    perform billing.check_job_balance(v_op.id);
  end if;
  perform billing.sync_project(v_op.project_ref);
  return jsonb_build_object('ok', true, 'duplicate', false, 'settlement', v_out, 'cap_breach', v_breach, 'overrun', v_overrun,
                            'operation', billing.operation_json(v_op));
end $$;

-- Cross-check for one finished job that ran alone at its provider: the provider's own balance
-- should have dropped by exactly the cost it reported. A difference is flagged, never charged.
create function billing.check_job_balance(p_operation_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_op billing.operations;
  v_used bigint;
begin
  select * into v_op from billing.operations where id = p_operation_id;
  if v_op.terminal_status <> 'completed' or v_op.provider_balance_before is null or v_op.provider_balance_after is null
     or v_op.submitted_at is null or v_op.terminal_at is null then
    return;
  end if;
  if exists (select 1 from billing.operations o
              where o.provider = v_op.provider and o.id <> v_op.id and o.submitted_at is not null
                and o.submitted_at < v_op.terminal_at and coalesce(o.terminal_at, o.closed_at, 'infinity'::timestamptz) > v_op.submitted_at) then
    return; -- another job ran at the same time: the shared balance can't be attributed
  end if;
  v_used := coalesce((select sum(consumed) from billing.reservations where operation_id = v_op.id and unit = 'generation'), 0) + v_op.overrun_generation;
  insert into billing.provider_checks (provider, operation_id, kind, expected, observed, difference, details)
  values (v_op.provider, v_op.id, 'job', v_used, v_op.provider_balance_before - v_op.provider_balance_after,
          v_op.provider_balance_before - v_op.provider_balance_after - v_used,
          jsonb_build_object('before', v_op.provider_balance_before, 'after', v_op.provider_balance_after))
  on conflict (operation_id, kind) do nothing;
  if v_op.provider_balance_before - v_op.provider_balance_after <> v_used then
    perform billing.raise_incident('provider_usage_mismatch', 'warning', v_op.user_id, v_op.id, null, false,
      jsonb_build_object('before', v_op.provider_balance_before, 'after', v_op.provider_balance_after, 'reported_cost', v_used,
                         'note', 'The provider''s balance moved by a different amount than the cost it reported for this job. Nothing was charged for the difference; check the provider''s records.'),
      'balance_check:job:' || v_op.id::text);
  end if;
end $$;

-- After the provider accepts an estimate_margin job: records its estimate and the provider's balance,
-- then raises the set-aside amount to the estimate plus the safety margin (p_max_*). If the customer
-- can't cover it, the daily limit would be passed, or a stop was already requested, the job is
-- stopped at once (the caller cancels it at the provider) and nothing more is set aside.
-- Called from server_billing_submission_outcome('accepted'), in the binding's own transaction.
create function billing.true_up(
  p_operation_id uuid, p_max_generation bigint, p_max_export bigint, p_estimate jsonb, p_balance_before bigint,
  p_daily_limit bigint, p_actor text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_op billing.operations;
  v_gen record;
  v_exp record;
  v_cur_gen bigint;
  v_cur_exp bigint;
  v_add_gen bigint;
  v_add_exp bigint;
  v_state text;
  v_prev billing.operations;
  v_between bigint;
  v_short text;
begin
  if p_max_generation is null or p_max_export is null or p_max_generation < 0 or p_max_export < 0 then
    raise exception 'invalid set-aside amount' using errcode = '22023';
  end if;
  select * into v_op from billing.operations where id = p_operation_id;
  if not found then return jsonb_build_object('ok', false, 'code', 'not_found'); end if;
  perform billing.lock_account(v_op.user_id);
  select * into v_op from billing.operations where id = p_operation_id for update;
  if v_op.cost_control <> 'estimate_margin' then raise exception 'not a capped-risk job' using errcode = '22023'; end if;
  if v_op.provider_estimate is not null then
    return jsonb_build_object('ok', true, 'duplicate', true, 'operation', billing.operation_json(v_op));
  end if;
  if v_op.state not in ('running', 'stopping') then
    return jsonb_build_object('ok', false, 'code', 'invalid_state', 'state', v_op.state);
  end if;
  update billing.operations
     set provider_estimate = coalesce(p_estimate, '{}'::jsonb) || jsonb_build_object('required_generation', p_max_generation, 'required_export', p_max_export),
         provider_balance_before = p_balance_before, updated_at = now()
   where id = v_op.id returning * into v_op;

  -- Gap cross-check: since the last job that ran alone finished, nothing else of ours ran, so the
  -- provider's balance should have dropped by what the jobs in between reported (normally nothing).
  if p_balance_before is not null then
    select * into v_prev from billing.operations o
     where o.provider = v_op.provider and o.id <> v_op.id and o.provider_balance_after is not null and o.terminal_at is not null
       and o.terminal_at <= v_op.submitted_at
     order by o.terminal_at desc limit 1;
    if v_prev.id is not null and not exists (
      select 1 from billing.operations o
       where o.provider = v_op.provider and o.id not in (v_op.id, v_prev.id) and o.submitted_at is not null
         and ((o.submitted_at < v_prev.terminal_at and coalesce(o.terminal_at, o.closed_at, 'infinity'::timestamptz) > v_prev.terminal_at)
              or (o.submitted_at < v_op.submitted_at and coalesce(o.terminal_at, o.closed_at, 'infinity'::timestamptz) > v_op.submitted_at)
              or (o.submitted_at >= v_prev.terminal_at and o.submitted_at < v_op.submitted_at and o.state not in ('settled', 'released')))
    ) then
      v_between := coalesce((select sum(r.consumed) from billing.reservations r join billing.operations o on o.id = r.operation_id
                              where o.provider = v_op.provider and r.unit = 'generation'
                                and o.submitted_at >= v_prev.terminal_at and o.submitted_at < v_op.submitted_at), 0)
                 + coalesce((select sum(o.overrun_generation) from billing.operations o
                              where o.provider = v_op.provider and o.submitted_at >= v_prev.terminal_at and o.submitted_at < v_op.submitted_at), 0);
      insert into billing.provider_checks (provider, operation_id, kind, expected, observed, difference, details)
      values (v_op.provider, v_op.id, 'gap', v_between, v_prev.provider_balance_after - p_balance_before,
              v_prev.provider_balance_after - p_balance_before - v_between,
              jsonb_build_object('previous_operation', v_prev.id, 'previous_after', v_prev.provider_balance_after, 'before', p_balance_before))
      on conflict (operation_id, kind) do nothing;
      if v_prev.provider_balance_after - p_balance_before > v_between then
        perform billing.raise_incident('provider_usage_mismatch', 'warning', v_op.user_id, v_op.id, null, false,
          jsonb_build_object('previous_after', v_prev.provider_balance_after, 'before', p_balance_before, 'recorded_between', v_between,
                             'note', 'The provider''s balance dropped between jobs by more than Era recorded (failed or canceled jobs it doesn''t report, or use outside Era).'),
          'balance_check:gap:' || v_op.id::text);
      end if;
    end if;
  end if;

  -- A stop was requested while it was being sent: nothing more is set aside; the caller cancels it.
  if v_op.state = 'stopping' then
    return jsonb_build_object('ok', false, 'code', 'stopping', 'state', v_op.state, 'cancel', true);
  end if;

  v_cur_gen := coalesce((select amount from billing.reservations where operation_id = v_op.id and unit = 'generation'), 0);
  v_cur_exp := coalesce((select amount from billing.reservations where operation_id = v_op.id and unit = 'export'), 0);
  v_add_gen := greatest(p_max_generation - v_cur_gen, 0);
  v_add_exp := greatest(p_max_export - v_cur_exp, 0);
  select * into v_gen from billing.totals(v_op.user_id, 'generation');
  select * into v_exp from billing.totals(v_op.user_id, 'export');
  if v_gen.remaining - v_gen.reserved < v_add_gen or v_exp.remaining - v_exp.reserved < v_add_exp then
    v_short := case when v_gen.remaining - v_gen.reserved < v_add_gen then 'generation' else 'export' end;
    v_state := billing.stop_operation(v_op.id, 'Not enough credits for the estimate plus the safety margin', p_actor, 'out_of_credits');
    return jsonb_build_object('ok', false, 'code', 'out_of_credits', 'unit', v_short, 'state', v_state, 'cancel', v_state = 'stopping',
      'generation', jsonb_build_object('available', v_gen.remaining - v_gen.reserved + v_cur_gen, 'required', greatest(p_max_generation, v_cur_gen)),
      'export', jsonb_build_object('available', v_exp.remaining - v_exp.reserved + v_cur_exp, 'required', greatest(p_max_export, v_cur_exp)));
  end if;
  if p_daily_limit is not null then
    perform 1 from billing.controls where id = 1 for update;
    if billing.daily_committed(v_op.provider) + v_add_gen > p_daily_limit then
      v_state := billing.stop_operation(v_op.id, 'The daily spending limit would be passed', p_actor, 'daily_limit');
      return jsonb_build_object('ok', false, 'code', 'daily_limit', 'state', v_state, 'cancel', v_state = 'stopping',
                                'limit', p_daily_limit, 'committed', billing.daily_committed(v_op.provider));
    end if;
  end if;
  perform billing.extend_reservation(v_op.id, v_op.user_id, 'generation', v_add_gen, p_actor);
  perform billing.extend_reservation(v_op.id, v_op.user_id, 'export', v_add_exp, p_actor);
  perform billing.spend_add(v_op.id, v_add_gen, 'estimate');
  update billing.operations set max_generation = greatest(max_generation, p_max_generation), max_export = greatest(max_export, p_max_export), updated_at = now()
   where id = v_op.id returning * into v_op;
  return jsonb_build_object('ok', true, 'duplicate', false, 'added', jsonb_build_object('generation', v_add_gen, 'export', v_add_exp),
                            'operation', billing.operation_json(v_op));
end $$;

-- Re-runs the true-up for a bound job whose estimate was never recorded (operator recovery).
create function public.server_billing_true_up(
  p_token text, p_operation_id uuid, p_max_generation bigint, p_max_export bigint, p_estimate jsonb, p_balance_before bigint,
  p_daily_limit bigint, p_actor text
) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform billing.assert_token(p_token);
  return billing.true_up(p_operation_id, p_max_generation, p_max_export, p_estimate, p_balance_before, p_daily_limit, p_actor);
end $$;

-- A finished video couldn't be copied into Era's storage. Counted; after five failures a person is told.
create function public.server_billing_delivery_failed(p_token text, p_operation_id uuid, p_detail text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_op billing.operations;
begin
  perform billing.assert_token(p_token);
  update billing.operations set delivery_attempts = delivery_attempts + 1, detail = left(coalesce(p_detail, detail), 500), updated_at = now()
   where id = p_operation_id and state in ('running', 'stopping') returning * into v_op;
  if not found then return jsonb_build_object('ok', false, 'code', 'invalid_state'); end if;
  if v_op.delivery_attempts >= 5 then
    perform billing.raise_incident('stuck_operation', 'critical', v_op.user_id, v_op.id, null, false,
      jsonb_build_object('attempts', v_op.delivery_attempts, 'detail', p_detail,
                         'note', 'The provider finished this video but it could not be copied into Era''s storage. Its set-aside is kept; check storage, then refresh it.'),
      'delivery:' || v_op.id::text);
  end if;
  return jsonb_build_object('ok', true, 'attempts', v_op.delivery_attempts, 'flagged', v_op.delivery_attempts = 5);
end $$;

create function public.server_billing_request_stop(p_token text, p_operation_id uuid, p_reason text, p_actor text, p_code text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_op billing.operations;
  v_state text;
begin
  perform billing.assert_token(p_token);
  perform billing.assert_actor(p_actor, p_reason);
  select * into v_op from billing.operations where id = p_operation_id;
  if not found then return jsonb_build_object('ok', false, 'code', 'not_found'); end if;
  perform billing.lock_account(v_op.user_id);
  v_state := billing.stop_operation(p_operation_id, p_reason, p_actor, p_code);
  return jsonb_build_object('ok', true, 'state', v_state, 'cancel', v_state = 'stopping');
end $$;

-- ── Drafts: preserved requests waiting for the customer to press Resume ──────

create function public.server_billing_save_draft(
  p_token text, p_user_id uuid, p_client_request_id text, p_project_ref text, p_parent_operation_id uuid, p_kind text, p_provider text,
  p_request jsonb, p_max_generation bigint, p_max_export bigint, p_reason text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v billing.drafts;
begin
  perform billing.assert_token(p_token);
  perform billing.lock_account(p_user_id);
  if p_project_ref is not null and not exists (select 1 from public.projects where ref = p_project_ref and user_id = p_user_id) then
    return jsonb_build_object('ok', false, 'code', 'project_not_found');
  end if;
  insert into billing.drafts (user_id, client_request_id, project_ref, parent_operation_id, kind, provider, request, max_generation, max_export, reason)
  values (p_user_id, p_client_request_id, p_project_ref, p_parent_operation_id, p_kind, p_provider, coalesce(p_request, '{}'::jsonb),
          p_max_generation, p_max_export, p_reason)
  on conflict (user_id, client_request_id) do update set reason = excluded.reason, updated_at = now()
  returning * into v;
  return jsonb_build_object('ok', true, 'draft', to_jsonb(v));
end $$;

create function public.server_billing_drafts(p_token text, p_user_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform billing.assert_token(p_token);
  return coalesce((select jsonb_agg(to_jsonb(d) order by d.created_at desc)
    from (select * from billing.drafts where user_id = p_user_id and status = 'waiting' order by created_at desc limit 20) d), '[]'::jsonb);
end $$;

-- Marks a draft resumed (with the operation it started) or discarded. Owner only.
create function public.server_billing_close_draft(p_token text, p_draft_id uuid, p_user_id uuid, p_status text, p_operation_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform billing.assert_token(p_token);
  if p_status not in ('resumed', 'discarded') then raise exception 'invalid status' using errcode = '22023'; end if;
  perform billing.lock_account(p_user_id);
  update billing.drafts set status = p_status, resumed_operation_id = p_operation_id, updated_at = now()
   where id = p_draft_id and user_id = p_user_id and status = 'waiting';
  if not found then return jsonb_build_object('ok', false, 'code', 'not_found'); end if;
  return jsonb_build_object('ok', true);
end $$;

-- ── Reads ───────────────────────────────────────────────────────────────────

create function public.server_billing_status(p_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform billing.assert_token(p_token);
  return (select jsonb_build_object('submissions_blocked', c.submissions_blocked, 'reason', c.reason, 'updated_at', c.updated_at, 'updated_by', c.updated_by)
            from billing.controls c where c.id = 1);
end $$;

create function public.server_billing_operation(p_token text, p_operation_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_op billing.operations;
begin
  perform billing.assert_token(p_token);
  select * into v_op from billing.operations where id = p_operation_id;
  if not found then return null; end if;
  return billing.operation_json(v_op);
end $$;

create function public.server_billing_operation_by_job(p_token text, p_provider text, p_provider_job_id text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_op billing.operations;
begin
  perform billing.assert_token(p_token);
  select * into v_op from billing.operations where provider = p_provider and provider_job_id = p_provider_job_id;
  if not found then return null; end if;
  return billing.operation_json(v_op);
end $$;

-- What a customer sees: balances, the reason work can't continue, their plan, active work.
create function public.server_billing_summary(p_token text, p_user_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_acct billing.accounts;
  v_controls billing.controls;
  v_sub billing.subscriptions;
  v_period billing.periods;
begin
  perform billing.assert_token(p_token);
  select * into v_acct from billing.accounts where user_id = p_user_id;
  select * into v_controls from billing.controls where id = 1;
  select * into v_sub from billing.subscriptions where user_id = p_user_id
   order by (status in ('active', 'trialing', 'past_due', 'unpaid', 'paused')) desc, provider_updated_at desc limit 1;
  if v_sub.id is not null then
    select * into v_period from billing.periods where subscription_id = v_sub.id order by seq desc limit 1;
  end if;
  return jsonb_build_object(
    'generation', billing.balance_json(p_user_id, 'generation'),
    'export', billing.balance_json(p_user_id, 'export'),
    'frozen', coalesce(v_acct.frozen, false),
    'frozen_reason', v_acct.frozen_reason,
    'submissions_blocked', v_controls.submissions_blocked,
    'subscription', case when v_sub.id is null then null else jsonb_build_object(
      'plan_id', v_sub.plan_id, 'status', v_sub.status, 'current_period_end', v_sub.current_period_end,
      'cancel_at_period_end', v_sub.cancel_at_period_end, 'ended_at', v_sub.ended_at, 'payment_method_status', v_sub.payment_method_status,
      'last_payment_failed_at', v_sub.last_payment_failed_at, 'provider', v_sub.provider, 'ref', v_sub.provider_subscription_id,
      'customer_ref', v_sub.customer_ref) end,
    'period', case when v_period.id is null then null else jsonb_build_object(
      'seq', v_period.seq, 'plan_id', v_period.plan_id, 'starts_at', v_period.starts_at,
      'generation_allowance', v_period.gen_allowance, 'export_allowance', v_period.export_allowance,
      'generation_carried_in', v_period.gen_carried_in, 'export_carried_in', v_period.export_carried_in) end,
    'operations', coalesce((select jsonb_agg(jsonb_build_object(
        'id', o.id, 'kind', o.kind, 'state', o.state, 'project_ref', o.project_ref,
        'max_generation', o.max_generation, 'max_export', o.max_export, 'stop_reason', o.stop_reason, 'stop_code', o.stop_code,
        'has_result', o.result is not null, 'has_partial', o.partial_result is not null,
        'created_at', o.created_at, 'updated_at', o.updated_at) order by o.created_at desc)
      from (select * from billing.operations where user_id = p_user_id order by created_at desc limit 20) o), '[]'::jsonb)
  );
end $$;

-- One chat's jobs (a project's operations), oldest first, for its owner only.
create function public.server_billing_project_operations(p_token text, p_user_id uuid, p_project_ref text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform billing.assert_token(p_token);
  return coalesce((select jsonb_agg(billing.operation_json(o) order by o.created_at)
                     from billing.operations o where o.user_id = p_user_id and o.project_ref = p_project_ref), '[]'::jsonb);
end $$;

-- The customer's chats that run on the billing engine, newest first.
create function public.server_billing_chat_projects(p_token text, p_user_id uuid, p_limit integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform billing.assert_token(p_token);
  return coalesce((select jsonb_agg(jsonb_build_object('ref', p.ref, 'title', p.title, 'created_at', p.created_at) order by p.created_at desc)
    from (select pr.ref, pr.title, pr.created_at from public.projects pr
           where pr.user_id = p_user_id and pr.deleted_at is null
             and exists (select 1 from billing.operations o where o.project_ref = pr.ref and o.user_id = p_user_id)
           order by pr.created_at desc limit least(greatest(p_limit, 1), 100)) p), '[]'::jsonb);
end $$;

-- Which of these projects are chat projects made on the billing engine, and whether one is still in progress.
create function public.server_billing_project_refs(p_token text, p_refs text[])
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform billing.assert_token(p_token);
  return coalesce((select jsonb_agg(jsonb_build_object('ref', x.ref, 'active', x.active) order by x.ref)
                     from (select o.project_ref as ref, bool_or(o.state not in ('settled', 'released')) as active
                             from billing.operations o where o.project_ref = any (p_refs) group by o.project_ref) x), '[]'::jsonb);
end $$;

-- What a provider has committed today across every customer (for the daily limit and /admin).
create function public.server_billing_provider_today(p_token text, p_provider text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform billing.assert_token(p_token);
  return jsonb_build_object('provider', p_provider, 'committed', billing.daily_committed(p_provider),
                            'day', to_char(now() at time zone 'utc', 'YYYY-MM-DD'));
end $$;

create function public.server_billing_ledger(p_token text, p_user_id uuid, p_limit integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform billing.assert_token(p_token);
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', l.id, 'unit', l.unit, 'entry', l.entry, 'amount', l.amount, 'reserved_delta', l.reserved_delta,
      'remaining_after', l.remaining_after, 'reserved_after', l.reserved_after, 'project_ref', l.project_ref,
      'reason', l.reason, 'created_at', l.created_at) order by l.id desc)
    from (select * from billing.ledger where user_id = p_user_id order by id desc limit least(greatest(p_limit, 1), 200)) l), '[]'::jsonb);
end $$;

-- Work the background sweep must do, oldest first.
create function public.server_billing_due(p_token text, p_limit integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_limit integer := least(greatest(p_limit, 1), 100);
begin
  perform billing.assert_token(p_token);
  return jsonb_build_object(
    'submit', coalesce((select jsonb_agg(o.id) from (select id from billing.operations where state = 'reserved' and next_attempt_at <= now() order by next_attempt_at limit v_limit) o), '[]'::jsonb),
    'stale_submitting', coalesce((select jsonb_agg(o.id) from (select id from billing.operations where state = 'submitting' and updated_at < now() - interval '5 minutes' order by updated_at limit v_limit) o), '[]'::jsonb),
    'follow', coalesce((select jsonb_agg(o.id) from (select id from billing.operations where state in ('running', 'stopping') order by updated_at limit v_limit) o), '[]'::jsonb),
    'settle', coalesce((select jsonb_agg(o.id) from (select id from billing.operations where state in ('completed', 'failed', 'canceled') order by updated_at limit v_limit) o), '[]'::jsonb)
  );
end $$;

-- ── Operator tools (every action needs an actor and a reason) ───────────────

create function public.server_billing_admin_overview(p_token text, p_limit integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_limit integer := least(greatest(p_limit, 1), 200);
begin
  perform billing.assert_token(p_token);
  return jsonb_build_object(
    'controls', (select to_jsonb(c) from billing.controls c where id = 1),
    'incidents', coalesce((select jsonb_agg(to_jsonb(i) || jsonb_build_object('email', p.email) order by i.created_at desc)
        from (select * from billing.incidents where status = 'open' order by created_at desc limit v_limit) i
        left join public.profiles p on p.id = i.user_id), '[]'::jsonb),
    'shortfalls', coalesce((select jsonb_agg(to_jsonb(s) || jsonb_build_object('email', p.email) order by s.created_at desc)
        from (select * from billing.shortfalls where status = 'open' order by created_at desc limit v_limit) s
        left join public.profiles p on p.id = s.user_id), '[]'::jsonb),
    'frozen', coalesce((select jsonb_agg(jsonb_build_object('user_id', a.user_id, 'email', p.email, 'reason', a.frozen_reason, 'since', a.frozen_at))
        from billing.accounts a join public.profiles p on p.id = a.user_id where a.frozen), '[]'::jsonb),
    'operations', coalesce((select jsonb_agg(billing.operation_json(o) || jsonb_build_object('email', p.email) order by o.updated_at)
        from (select * from billing.operations
               where state in ('submission_uncertain', 'reconciling', 'stopping', 'completed', 'failed', 'canceled')
                  or (state = 'reserved' and attempts > 0) or (state = 'running' and delivery_attempts > 0)
                  or (state = 'submitting' and updated_at < now() - interval '5 minutes')
               order by updated_at limit v_limit) o
        join public.profiles p on p.id = o.user_id), '[]'::jsonb),
    'events', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'provider', e.provider, 'event_name', e.event_name, 'status', e.status,
                                                            'attempts', e.attempts, 'last_error', e.last_error, 'received_at', e.received_at) order by e.received_at)
        from (select * from billing.provider_events where status in ('pending_retry', 'needs_review') order by received_at limit v_limit) e), '[]'::jsonb),
    'payment_failures', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'email', p.email, 'reason', f.reason, 'attempt', f.attempt,
                                                                      'amount_cents', f.amount_cents, 'currency', f.currency, 'code', f.failure_code,
                                                                      'final', f.final, 'next_retry_at', f.next_retry_at, 'occurred_at', f.occurred_at) order by f.occurred_at desc)
        from (select * from billing.payment_failures where occurred_at > now() - interval '30 days' order by occurred_at desc limit v_limit) f
        left join public.profiles p on p.id = f.user_id), '[]'::jsonb),
    'past_due', coalesce((select jsonb_agg(jsonb_build_object('email', p.email, 'plan_id', s.plan_id, 'status', s.status,
                                                              'payment_method_status', s.payment_method_status, 'since', s.last_payment_failed_at))
        from billing.subscriptions s join public.profiles p on p.id = s.user_id where s.status in ('past_due', 'unpaid')), '[]'::jsonb),
    -- Daily cross-check: per UTC day, what the provider's balance showed against what Era recorded.
    'provider_checks', coalesce((select jsonb_agg(jsonb_build_object('day', d.day, 'provider', d.provider, 'checks', d.checks,
                                                                     'expected', d.expected, 'observed', d.observed, 'unexplained', d.unexplained) order by d.day desc)
        from (select to_char(c.created_at at time zone 'utc', 'YYYY-MM-DD') as day, c.provider, count(*) as checks,
                     sum(c.expected) as expected, sum(c.observed) as observed, sum(greatest(c.difference, 0)) as unexplained
                from billing.provider_checks c where c.created_at > now() - interval '30 days'
               group by 1, 2) d), '[]'::jsonb),
    'overruns', coalesce((select jsonb_agg(jsonb_build_object('operation_id', o.id, 'email', p.email, 'provider', o.provider,
                                                              'generation', o.overrun_generation, 'export', o.overrun_export,
                                                              'estimate', o.provider_estimate, 'at', o.closed_at) order by o.closed_at desc)
        from billing.operations o join public.profiles p on p.id = o.user_id
       where (o.overrun_generation > 0 or o.overrun_export > 0) and o.closed_at > now() - interval '30 days'), '[]'::jsonb)
  );
end $$;

create function public.server_billing_admin_set_controls(p_token text, p_blocked boolean, p_reason text, p_actor text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform billing.assert_token(p_token);
  perform billing.assert_actor(p_actor, p_reason);
  update billing.controls set submissions_blocked = p_blocked, reason = left(p_reason, 500), updated_by = p_actor, updated_at = now() where id = 1;
  perform billing.audit(p_actor, case when p_blocked then 'block_submissions' else 'allow_submissions' end, null, p_reason, '{}'::jsonb);
  return (select to_jsonb(c) from billing.controls c where id = 1);
end $$;

-- Positive: a new adjustment lot. Negative: removes unreserved credits, oldest first.
create function public.server_billing_admin_adjust(p_token text, p_user_id uuid, p_unit text, p_amount bigint, p_actor text, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_t record;
  v_left bigint;
  v_take bigint;
  v_lot billing.lots;
begin
  perform billing.assert_token(p_token);
  perform billing.assert_actor(p_actor, p_reason);
  if p_unit not in ('generation', 'export') or p_amount is null or p_amount = 0 then raise exception 'invalid adjustment' using errcode = '22023'; end if;
  perform billing.lock_account(p_user_id);
  if p_amount > 0 then
    perform billing.grant_lot(p_user_id, p_unit, 'adjustment', null, null, p_amount, p_actor, 'Operator adjustment: ' || p_reason);
  else
    select * into v_t from billing.totals(p_user_id, p_unit);
    if v_t.remaining - v_t.reserved < -p_amount then
      return jsonb_build_object('ok', false, 'code', 'insufficient_available', 'available', v_t.remaining - v_t.reserved);
    end if;
    v_left := -p_amount;
    for v_lot in select * from billing.lots where user_id = p_user_id and unit = p_unit and unspent - reserved > 0 order by ord for update loop
      exit when v_left = 0;
      v_take := least(v_lot.unspent - v_lot.reserved, v_left);
      update billing.lots set unspent = unspent - v_take, revoked = revoked + v_take where id = v_lot.id;
      perform billing.log(p_user_id, p_unit, 'adjust', -v_take, 0, v_lot.id, null, null, p_actor, 'Operator adjustment: ' || p_reason);
      v_left := v_left - v_take;
    end loop;
  end if;
  perform billing.audit(p_actor, 'adjust', p_user_id::text, p_reason, jsonb_build_object('unit', p_unit, 'amount', p_amount));
  return jsonb_build_object('ok', true, 'balance', billing.balance_json(p_user_id, p_unit));
end $$;

create function public.server_billing_admin_resolve_incident(p_token text, p_incident_id uuid, p_actor text, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform billing.assert_token(p_token);
  perform billing.assert_actor(p_actor, p_reason);
  update billing.incidents set status = 'resolved', resolved_by = p_actor, resolved_reason = left(p_reason, 500), resolved_at = now()
   where id = p_incident_id and status = 'open';
  if not found then return jsonb_build_object('ok', false, 'code', 'not_open'); end if;
  perform billing.audit(p_actor, 'resolve_incident', p_incident_id::text, p_reason, '{}'::jsonb);
  return jsonb_build_object('ok', true);
end $$;

create function public.server_billing_admin_resolve_shortfall(p_token text, p_shortfall_id uuid, p_actor text, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_s billing.shortfalls;
begin
  perform billing.assert_token(p_token);
  perform billing.assert_actor(p_actor, p_reason);
  select * into v_s from billing.shortfalls where id = p_shortfall_id;
  if not found then return jsonb_build_object('ok', false, 'code', 'not_found'); end if;
  perform billing.lock_account(v_s.user_id);
  update billing.shortfalls set status = 'resolved', resolution = left(p_reason, 500), resolved_by = p_actor, resolved_at = now()
   where id = p_shortfall_id and status = 'open';
  if not found then return jsonb_build_object('ok', false, 'code', 'not_open'); end if;
  perform billing.audit(p_actor, 'resolve_shortfall', p_shortfall_id::text, p_reason, jsonb_build_object('amount', v_s.amount, 'unit', v_s.unit));
  return jsonb_build_object('ok', true);
end $$;

create function public.server_billing_admin_freeze(p_token text, p_user_id uuid, p_actor text, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform billing.assert_token(p_token);
  perform billing.assert_actor(p_actor, p_reason);
  perform billing.lock_account(p_user_id);
  perform billing.freeze(p_user_id, p_reason);
  perform billing.audit(p_actor, 'freeze', p_user_id::text, p_reason, '{}'::jsonb);
  return jsonb_build_object('ok', true);
end $$;

-- Unfreezing needs every shortfall and account-blocking incident resolved first.
create function public.server_billing_admin_unfreeze(p_token text, p_user_id uuid, p_actor text, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform billing.assert_token(p_token);
  perform billing.assert_actor(p_actor, p_reason);
  perform billing.lock_account(p_user_id);
  if exists (select 1 from billing.shortfalls where user_id = p_user_id and status = 'open') then
    return jsonb_build_object('ok', false, 'code', 'shortfall_open');
  end if;
  if exists (select 1 from billing.incidents where user_id = p_user_id and status = 'open' and blocks_account) then
    return jsonb_build_object('ok', false, 'code', 'incident_open');
  end if;
  update billing.accounts set frozen = false, frozen_reason = null, frozen_at = null, updated_at = now() where user_id = p_user_id;
  perform billing.audit(p_actor, 'unfreeze', p_user_id::text, p_reason, '{}'::jsonb);
  return jsonb_build_object('ok', true);
end $$;

-- After checking the provider's records: the request never arrived → release everything.
create function public.server_billing_admin_release_unsent(p_token text, p_operation_id uuid, p_actor text, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_op billing.operations;
begin
  perform billing.assert_token(p_token);
  perform billing.assert_actor(p_actor, p_reason);
  select * into v_op from billing.operations where id = p_operation_id;
  if not found then return jsonb_build_object('ok', false, 'code', 'not_found'); end if;
  perform billing.lock_account(v_op.user_id);
  select * into v_op from billing.operations where id = p_operation_id for update;
  if v_op.state not in ('submission_uncertain', 'submitting') or v_op.provider_job_id is not null then
    return jsonb_build_object('ok', false, 'code', 'invalid_state', 'state', v_op.state);
  end if;
  perform billing.release_operation(v_op.id, p_actor, 'Operator confirmed it never reached the provider: ' || p_reason);
  update billing.incidents set status = 'resolved', resolved_by = p_actor, resolved_reason = left(p_reason, 500), resolved_at = now()
   where operation_id = v_op.id and kind in ('uncertain_submission', 'stuck_operation') and status = 'open';
  perform billing.audit(p_actor, 'release_unsent', v_op.id::text, p_reason, '{}'::jsonb);
  return jsonb_build_object('ok', true);
end $$;

-- After checking the provider's records: enter the job's real final usage and settle it.
create function public.server_billing_admin_settle_manual(p_token text, p_operation_id uuid, p_generation bigint, p_export bigint, p_actor text, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_op billing.operations;
  v_ref text := 'operator:' || to_char(clock_timestamp(), 'YYYYMMDDHH24MISSUS');
begin
  perform billing.assert_token(p_token);
  perform billing.assert_actor(p_actor, p_reason);
  if p_generation is null or p_export is null or p_generation < 0 or p_export < 0 then raise exception 'invalid usage' using errcode = '22023'; end if;
  select * into v_op from billing.operations where id = p_operation_id;
  if not found then return jsonb_build_object('ok', false, 'code', 'not_found'); end if;
  perform billing.lock_account(v_op.user_id);
  select * into v_op from billing.operations where id = p_operation_id for update;
  if v_op.state not in ('completed', 'failed', 'canceled', 'reconciling', 'submission_uncertain', 'stopping', 'running') then
    return jsonb_build_object('ok', false, 'code', 'invalid_state', 'state', v_op.state);
  end if;
  -- The operator's figures are recorded alongside the provider's (nothing is edited or deleted)
  -- and take precedence over them (see billing.usage_total).
  update billing.operations set state = 'reconciling', usage_conflict = false, updated_at = now() where id = v_op.id;
  insert into billing.usage_reports (operation_id, unit, mode, source, source_ref, quantity, final, actor)
  values (v_op.id, 'generation', 'cumulative', 'operator', v_ref, p_generation, true, p_actor),
         (v_op.id, 'export', 'cumulative', 'operator', v_ref, p_export, true, p_actor);
  perform billing.audit(p_actor, 'settle_manual', v_op.id::text, p_reason, jsonb_build_object('generation', p_generation, 'export', p_export));
  update billing.incidents set status = 'resolved', resolved_by = p_actor, resolved_reason = left(p_reason, 500), resolved_at = now()
   where operation_id = v_op.id and kind in ('uncertain_submission', 'stuck_operation', 'missing_usage', 'conflicting_usage') and status = 'open';
  return public.server_billing_settle(p_token, v_op.id, p_actor);
end $$;

-- Incidents found outside the database (e.g. a payment that doesn't match its plan).
create function public.server_billing_report_incident(
  p_token text, p_kind text, p_severity text, p_user_id uuid, p_freeze boolean, p_details jsonb, p_dedupe_key text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform billing.assert_token(p_token);
  if p_user_id is not null and coalesce(p_freeze, false) then
    perform billing.lock_account(p_user_id);
    perform billing.freeze(p_user_id, coalesce(p_details->>'note', 'Frozen pending review of a billing incident.'));
  end if;
  v_id := billing.raise_incident(p_kind, p_severity, p_user_id, null, null, coalesce(p_freeze, false), p_details, p_dedupe_key);
  return jsonb_build_object('ok', true, 'incident_id', v_id);
end $$;

-- Every rule above, re-checked from first principles. Empty array = consistent.
create function public.server_billing_check_invariants(p_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v jsonb := '[]'::jsonb;
begin
  perform billing.assert_token(p_token);
  -- Each lot's reserved amount equals what open reservations hold on it.
  v := v || coalesce((select jsonb_agg(jsonb_build_object('check', 'lot_reserved_matches_reservations', 'lot_id', l.id, 'lot', l.reserved, 'held', h.held))
    from billing.lots l
    left join (select rl.lot_id, sum(rl.amount - rl.consumed - rl.released) as held
                 from billing.reservation_lots rl join billing.reservations r on r.id = rl.reservation_id
                where r.status = 'held' group by rl.lot_id) h on h.lot_id = l.id
   where l.reserved <> coalesce(h.held, 0)), '[]'::jsonb);
  -- The ledger re-derives every balance exactly.
  v := v || coalesce((select jsonb_agg(jsonb_build_object('check', 'ledger_matches_lots', 'user_id', x.user_id, 'unit', x.unit,
                                                           'ledger_remaining', x.lr, 'lots_remaining', x.lu, 'ledger_reserved', x.lres, 'lots_reserved', x.lrv))
    from (select coalesce(a.user_id, b.user_id) as user_id, coalesce(a.unit, b.unit) as unit,
                 coalesce(a.lr, 0) as lr, coalesce(b.lu, 0) as lu, coalesce(a.lres, 0) as lres, coalesce(b.lrv, 0) as lrv
            from (select user_id, unit, sum(amount) as lr, sum(reserved_delta) as lres from billing.ledger group by user_id, unit) a
            full join (select user_id, unit, sum(unspent) as lu, sum(reserved) as lrv from billing.lots group by user_id, unit) b
              on a.user_id = b.user_id and a.unit = b.unit) x
   where x.lr <> x.lu or x.lres <> x.lrv), '[]'::jsonb);
  -- A reservation's lots add up to it.
  v := v || coalesce((select jsonb_agg(jsonb_build_object('check', 'reservation_lots_sum', 'reservation_id', r.id))
    from billing.reservations r
    join (select reservation_id, sum(amount) a, sum(consumed) c, sum(released) rel from billing.reservation_lots group by reservation_id) s on s.reservation_id = r.id
   where s.a <> r.amount or s.c <> r.consumed or s.rel <> r.released), '[]'::jsonb);
  -- Closed operations hold nothing; open-liability operations still hold their reservations.
  v := v || coalesce((select jsonb_agg(jsonb_build_object('check', 'closed_operation_holds_nothing', 'operation_id', o.id))
    from billing.operations o where o.state in ('settled', 'released')
     and exists (select 1 from billing.reservations r where r.operation_id = o.id and r.status = 'held')), '[]'::jsonb);
  v := v || coalesce((select jsonb_agg(jsonb_build_object('check', 'open_operation_keeps_reservation', 'operation_id', o.id))
    from billing.operations o where o.state not in ('settled', 'released')
     and exists (select 1 from billing.reservations r where r.operation_id = o.id and r.status <> 'held')), '[]'::jsonb);
  -- Revoked lots never hold unreserved credits.
  v := v || coalesce((select jsonb_agg(jsonb_build_object('check', 'revoked_lot_has_free_credits', 'lot_id', l.id))
    from billing.lots l where l.revoked_at is not null and l.unspent - l.reserved > 0), '[]'::jsonb);
  -- One active job per account.
  v := v || coalesce((select jsonb_agg(jsonb_build_object('check', 'one_active_job', 'user_id', x.user_id, 'active', x.n))
    from (select user_id, count(*) n from billing.operations
           where state in ('reserved', 'submitting', 'submission_uncertain', 'running', 'stopping') group by user_id) x where x.n > 1), '[]'::jsonb);
  -- Every grant is backed by a paid payment or an audited adjustment.
  v := v || coalesce((select jsonb_agg(jsonb_build_object('check', 'grant_without_payment', 'lot_id', l.id))
    from billing.lots l left join billing.payments p on p.id = l.payment_id
   where l.kind <> 'adjustment' and p.id is null), '[]'::jsonb);
  -- An account with an open shortfall is frozen.
  v := v || coalesce((select jsonb_agg(jsonb_build_object('check', 'shortfall_not_frozen', 'user_id', s.user_id))
    from (select distinct user_id from billing.shortfalls where status = 'open') s
    join billing.accounts a on a.user_id = s.user_id where not a.frozen), '[]'::jsonb);
  return v;
end $$;

-- ── Permissions ─────────────────────────────────────────────────────────────
-- Internal helpers: owner only.
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'billing' loop
    execute format('revoke all on function %s from public', f.sig);
  end loop;
  -- Token-gated entry points: callable with the publishable key, useless without ERA_SERVER_TOKEN.
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname like 'server\_billing\_%' loop
    execute format('revoke all on function %s from public', f.sig);
    execute format('grant execute on function %s to anon, authenticated', f.sig);
  end loop;
end $$;
