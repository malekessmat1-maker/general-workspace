-- Claude studio: plan credits, jobs, the per-job usage log and the spend governor.
--
-- APPLIED to production 2026-10-19 (owner approved), in four parts.
--
-- Credits are stored in TENTHS so fractional prices stay exact integers:
--   export 10 (1.0) · Opus export 15 (1.5) · revision 3 (0.3) after 2 free per export · reference-video analysis 5 (0.5)
-- Plans: starter 50 (5 credits, one-time) · pro 300 (30 credits, each paid month). There is no free tier:
-- a new account has no Claude credits until a plan is paid for or an operator adjusts the balance.
--
-- Spend governor (all decisions are made here, under one lock on the month's spend row, so
-- concurrent requests can never jointly pass a limit):
--   ceiling   = claude_settings.SPEND_CEILING_USD (no ceiling set → every call is refused)
--   used      = month_spend_usd + reserved_usd (in-flight calls count at their worst-case cost)
--   used ≥ 100% of the ceiling, or this call would pass it  → refused ("high demand")
--   used ≥ 70%                                              → LOW_BALANCE_MODE: Opus jobs are queued
--                                                              (or run on Sonnet when the caller allows it)
--   daily cap = (ceiling − used) ÷ days left in the month (today included) × 1.5;
--               today's spend + reservations + this call's worst case must fit under it
--   per user  = 5 exports a UTC day (failed or cancelled ones don't count)
-- Every call reserves its worst-case cost before it is sent; finishing replaces the reservation
-- with the real cost and writes one claude_usage row.

create schema if not exists claude;
revoke all on schema claude from public;

-- ── Tables ──────────────────────────────────────────────────────────────────

create table public.claude_settings (
  key        text primary key check (key ~ '^[A-Z][A-Z0-9_]{1,63}$'),
  value      text not null check (char_length(value) <= 200),
  updated_at timestamptz not null default now(),
  updated_by text not null
);

create table public.claude_wallets (
  user_id        uuid primary key references public.profiles(id) on delete cascade,
  balance_tenths bigint not null default 0 check (balance_tenths >= 0),
  updated_at     timestamptz not null default now()
);

create table public.claude_jobs (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles(id) on delete cascade,
  kind           text not null check (kind in ('caption_only', 'full_motion', 'hybrid', 'other')),
  job_type       text not null check (job_type in ('export', 'revision', 'analysis')),
  parent_job_id  uuid references public.claude_jobs(id),
  routed_model   text not null check (routed_model in ('claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-opus-5-5')),
  model          text not null check (model in ('claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-opus-5-5')),
  status         text not null check (status in ('queued', 'running', 'succeeded', 'failed', 'cancelled')),
  low_balance    boolean not null default false,
  queued_reason  text,
  credits_tenths integer not null check (credits_tenths >= 0),
  refunded       boolean not null default false,
  est_cost_usd   numeric(12, 6) not null check (est_cost_usd >= 0),
  reserved_month date,
  reserved_day   date,
  cost_usd       numeric(12, 6) check (cost_usd >= 0),
  input          jsonb not null check (jsonb_typeof(input) = 'object'),
  client_request_id text check (client_request_id ~ '^[A-Za-z0-9_-]{8,80}$'),
  output         text,
  error          text,
  created_at     timestamptz not null default now(),
  started_at     timestamptz,
  finished_at    timestamptz,
  check ((job_type = 'revision') = (parent_job_id is not null)),
  check (job_type <> 'revision' or model <> 'claude-opus-5-5'),
  check (status <> 'running' or (reserved_month is not null and reserved_day is not null))
);
create index claude_jobs_user_created on public.claude_jobs (user_id, created_at desc);
create index claude_jobs_open on public.claude_jobs (status, created_at) where status in ('queued', 'running');
create index claude_jobs_parent on public.claude_jobs (parent_job_id) where parent_job_id is not null;
-- An API caller's Idempotency-Key: the same key returns the same job instead of starting another.
create unique index claude_jobs_request_once on public.claude_jobs (user_id, client_request_id) where client_request_id is not null;

create table public.claude_credit_ledger (
  id             bigserial primary key,
  user_id        uuid not null references public.profiles(id) on delete cascade,
  entry          text not null check (entry in ('grant', 'charge', 'refund', 'adjust')),
  delta_tenths   bigint not null check (delta_tenths <> 0),
  balance_after  bigint not null check (balance_after >= 0),
  job_id         uuid references public.claude_jobs(id),
  plan           text check (plan in ('starter', 'pro')),
  payment_ref    text,
  actor          text not null,
  reason         text not null,
  created_at     timestamptz not null default now(),
  check (entry <> 'grant' or (plan is not null and payment_ref is not null)),
  check (entry not in ('charge', 'refund') or job_id is not null)
);
create unique index claude_ledger_grant_once on public.claude_credit_ledger (payment_ref) where entry = 'grant';
create unique index claude_ledger_charge_once on public.claude_credit_ledger (job_id) where entry = 'charge';
create unique index claude_ledger_refund_once on public.claude_credit_ledger (job_id) where entry = 'refund';
create index claude_ledger_user on public.claude_credit_ledger (user_id, created_at desc);

create table public.claude_usage (
  id                          bigserial primary key,
  job_id                      uuid not null unique references public.claude_jobs(id),
  user_id                     uuid not null references public.profiles(id) on delete cascade,
  model                       text not null,
  input_tokens                integer not null default 0 check (input_tokens >= 0),
  output_tokens               integer not null default 0 check (output_tokens >= 0),
  cache_creation_input_tokens integer not null default 0 check (cache_creation_input_tokens >= 0),
  cache_read_input_tokens     integer not null default 0 check (cache_read_input_tokens >= 0),
  cost_usd                    numeric(12, 6) not null check (cost_usd >= 0),
  cost_estimated              boolean not null default false,
  outcome                     text not null check (outcome in ('succeeded', 'failed')),
  created_at                  timestamptz not null default now()
);
create index claude_usage_created on public.claude_usage (created_at desc);

create table public.claude_spend_months (
  month           date primary key check (extract(day from month) = 1),
  month_spend_usd numeric(14, 6) not null default 0 check (month_spend_usd >= 0),
  reserved_usd    numeric(14, 6) not null default 0 check (reserved_usd >= 0),
  updated_at      timestamptz not null default now()
);

create table public.claude_spend_days (
  day          date primary key,
  spend_usd    numeric(14, 6) not null default 0 check (spend_usd >= 0),
  reserved_usd numeric(14, 6) not null default 0 check (reserved_usd >= 0),
  updated_at   timestamptz not null default now()
);

-- Nothing here is readable or writable by clients: only the token-gated functions below.
do $$
declare t text;
begin
  foreach t in array array['claude_settings', 'claude_wallets', 'claude_jobs', 'claude_credit_ledger', 'claude_usage',
                           'claude_spend_months', 'claude_spend_days'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public', t);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on public.%I from anon', t); end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then execute format('revoke all on public.%I from authenticated', t); end if;
  end loop;
end $$;

-- The credit ledger and the usage log are append-only.
create function claude.append_only() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception '% is append-only', tg_table_name using errcode = '42501';
end $$;
create trigger claude_ledger_append_only before update or delete on public.claude_credit_ledger
  for each row execute function claude.append_only();
create trigger claude_usage_append_only before update or delete on public.claude_usage
  for each row execute function claude.append_only();

-- ── Internal helpers ────────────────────────────────────────────────────────

create function claude.assert_token(p_token text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_token is null or not exists (select 1 from private.server_secret s where s.id = 1 and s.token = p_token) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end $$;

create function claude.assert_actor(p_actor text, p_reason text) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if p_actor is null or char_length(btrim(p_actor)) = 0 or char_length(p_actor) > 200 then
    raise exception 'an actor is required' using errcode = '22023';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) < 3 or char_length(p_reason) > 500 then
    raise exception 'a reason is required' using errcode = '22023';
  end if;
end $$;

-- The ceiling in USD, or null when it isn't set to a positive number.
create function claude.ceiling() returns numeric
language sql stable security definer set search_path = '' as $$
  select case when s.value ~ '^[0-9]{1,9}(\.[0-9]{1,6})?$' and s.value::numeric > 0 then s.value::numeric end
    from public.claude_settings s where s.key = 'SPEND_CEILING_USD'
$$;

create function claude.today() returns date
language sql stable set search_path = '' as $$ select (now() at time zone 'utc')::date $$;

-- Locks a month's spend row (creating it on first use). Every spend change takes this lock first.
create function claude.lock_month(p_month date) returns public.claude_spend_months
language plpgsql security definer set search_path = '' as $$
declare r public.claude_spend_months;
begin
  insert into public.claude_spend_months (month) values (p_month) on conflict do nothing;
  select * into r from public.claude_spend_months where month = p_month for update;
  return r;
end $$;

-- The governor's view of a month, for a given day in it.
create function claude.state(p_m public.claude_spend_months, p_day date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_ceiling numeric := claude.ceiling();
  v_used numeric := p_m.month_spend_usd + p_m.reserved_usd;
  v_days integer := (date_trunc('month', p_day) + interval '1 month')::date - p_day;
  v_today numeric := coalesce((select d.spend_usd + d.reserved_usd from public.claude_spend_days d where d.day = p_day), 0);
  v_ratio numeric;
  v_cap numeric;
begin
  if v_ceiling is not null then
    v_ratio := v_used / v_ceiling;
    v_cap := greatest(v_ceiling - v_used, 0) / v_days * 1.5;
  end if;
  return jsonb_build_object(
    'month', p_m.month, 'day', p_day, 'ceiling_usd', v_ceiling,
    'month_spend_usd', p_m.month_spend_usd, 'reserved_usd', p_m.reserved_usd, 'used_ratio', round(v_ratio, 6),
    'days_remaining', v_days, 'daily_cap_usd', round(v_cap, 6), 'today_used_usd', v_today,
    'mode', case when v_ceiling is null then 'stopped' when v_ratio >= 1 then 'stopped' when v_ratio >= 0.7 then 'low_balance' else 'normal' end,
    'stop_reason', case when v_ceiling is null then 'ceiling_not_set' when v_ratio >= 1 then 'ceiling_reached' end);
end $$;

-- Locks a customer's wallet (creating it on first use, empty: there is no free tier).
create function claude.lock_wallet(p_user_id uuid) returns public.claude_wallets
language plpgsql security definer set search_path = '' as $$
declare r public.claude_wallets;
begin
  insert into public.claude_wallets (user_id) values (p_user_id) on conflict do nothing;
  select * into r from public.claude_wallets where user_id = p_user_id for update;
  return r;
end $$;

-- Applies a credit change and its ledger row together. Never lets a balance go below zero.
create function claude.move_credits(p_user_id uuid, p_entry text, p_delta bigint, p_job_id uuid, p_plan text, p_payment_ref text,
                                    p_actor text, p_reason text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_w public.claude_wallets := claude.lock_wallet(p_user_id); v_after bigint;
begin
  v_after := v_w.balance_tenths + p_delta;
  if v_after < 0 then raise exception 'insufficient credits' using errcode = '22023'; end if;
  update public.claude_wallets set balance_tenths = v_after, updated_at = now() where user_id = p_user_id;
  insert into public.claude_credit_ledger (user_id, entry, delta_tenths, balance_after, job_id, plan, payment_ref, actor, reason)
  values (p_user_id, p_entry, p_delta, v_after, p_job_id, p_plan, p_payment_ref, p_actor, p_reason);
  return v_after;
end $$;

create function claude.job_json(j public.claude_jobs) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', j.id, 'user_id', j.user_id, 'kind', j.kind, 'job_type', j.job_type, 'parent_job_id', j.parent_job_id,
    'routed_model', j.routed_model, 'model', j.model, 'status', j.status, 'low_balance', j.low_balance, 'queued_reason', j.queued_reason,
    'credits_tenths', j.credits_tenths, 'refunded', j.refunded, 'est_cost_usd', j.est_cost_usd, 'cost_usd', j.cost_usd,
    'input', j.input, 'output', j.output, 'error', j.error, 'created_at', j.created_at, 'started_at', j.started_at, 'finished_at', j.finished_at)
$$;

create function claude.refuse(p_code text, p_reason text, p_extra jsonb default '{}'::jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('ok', false, 'code', p_code, 'reason', p_reason) || p_extra
$$;

-- ── Entry points (token-gated) ──────────────────────────────────────────────

-- Admits a job, or refuses it. p_est maps each model the job may run on to its worst-case cost in USD.
create function public.server_claude_start_job(p_token text, p_user_id uuid, p_kind text, p_job_type text, p_parent_job_id uuid,
                                               p_model text, p_est jsonb, p_allow_downgrade boolean, p_input jsonb,
                                               p_client_request_id text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_day date := claude.today();
  v_m public.claude_spend_months;
  v_state jsonb;
  v_ceiling numeric;
  v_used numeric;
  v_low boolean;
  v_model text := p_model;
  v_status text := 'running';
  v_est numeric;
  v_charge integer;
  v_parent public.claude_jobs;
  v_n integer;
  v_balance bigint;
  v_job public.claude_jobs;
begin
  perform claude.assert_token(p_token);
  if p_kind is null or p_kind not in ('caption_only', 'full_motion', 'hybrid', 'other') then raise exception 'unknown kind' using errcode = '22023'; end if;
  if p_job_type is null or p_job_type not in ('export', 'revision', 'analysis') then raise exception 'unknown job type' using errcode = '22023'; end if;
  if p_model is null or p_model not in ('claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-opus-5-5') then raise exception 'unknown model' using errcode = '22023'; end if;
  if p_job_type = 'revision' and p_model = 'claude-opus-5-5' then raise exception 'revisions run on Sonnet or Haiku' using errcode = '22023'; end if;
  if (p_job_type = 'revision') <> (p_parent_job_id is not null) then raise exception 'only a revision has a parent export' using errcode = '22023'; end if;
  if p_input is null or jsonb_typeof(p_input) <> 'object' then raise exception 'input is required' using errcode = '22023'; end if;
  if p_est is null or jsonb_typeof(p_est) <> 'object' then raise exception 'estimates are required' using errcode = '22023'; end if;
  if p_client_request_id is not null and p_client_request_id !~ '^[A-Za-z0-9_-]{8,80}$' then raise exception 'invalid request id' using errcode = '22023'; end if;

  -- A repeated request (same key) gets the job it already started, and nothing more is charged
  -- (checked before the limits, so a retry during high demand still finds its job).
  if p_client_request_id is not null then
    select * into v_job from public.claude_jobs where user_id = p_user_id and client_request_id = p_client_request_id;
    if found then
      return jsonb_build_object('ok', true, 'duplicate', true, 'job', claude.job_json(v_job),
        'balance_tenths', coalesce((select w.balance_tenths from public.claude_wallets w where w.user_id = p_user_id), 0));
    end if;
  end if;

  -- Spend first (one lock on the month row serializes every admission).
  v_m := claude.lock_month(date_trunc('month', v_day)::date);
  insert into public.claude_spend_days (day) values (v_day) on conflict do nothing;
  v_state := claude.state(v_m, v_day);
  if v_state->>'mode' = 'stopped' then return claude.refuse('high_demand', v_state->>'stop_reason'); end if;
  v_ceiling := (v_state->>'ceiling_usd')::numeric;
  v_used := v_m.month_spend_usd + v_m.reserved_usd;
  v_low := v_state->>'mode' = 'low_balance';
  if v_low and v_model = 'claude-opus-5-5' then
    if coalesce(p_allow_downgrade, false) then v_model := 'claude-sonnet-5-5'; else v_status := 'queued'; end if;
  end if;
  v_est := case when jsonb_typeof(p_est->v_model) = 'number' then (p_est->>v_model)::numeric end;
  if v_est is null or v_est < 0 then raise exception 'a cost estimate for % is required', v_model using errcode = '22023'; end if;
  if v_status = 'running' then
    if v_used + v_est > v_ceiling then return claude.refuse('high_demand', 'ceiling_reached'); end if;
    if (v_state->>'today_used_usd')::numeric + v_est > (v_state->>'daily_cap_usd')::numeric then
      return claude.refuse('high_demand', 'daily_cap');
    end if;
  end if;

  -- Then the customer (wallet lock after the month lock, always in this order).
  v_balance := (claude.lock_wallet(p_user_id)).balance_tenths;
  if p_job_type = 'revision' then
    select * into v_parent from public.claude_jobs where id = p_parent_job_id;
    if not found or v_parent.user_id <> p_user_id or v_parent.job_type <> 'export' then
      return claude.refuse('invalid_parent', 'that export was not found');
    end if;
    if v_parent.status <> 'succeeded' then return claude.refuse('invalid_parent', 'that export is not finished'); end if;
    select count(*) into v_n from public.claude_jobs
     where parent_job_id = v_parent.id and job_type = 'revision' and status not in ('failed', 'cancelled');
    v_charge := case when v_n < 2 then 0 else 3 end;
  elsif p_job_type = 'export' then
    select count(*) into v_n from public.claude_jobs
     where user_id = p_user_id and job_type = 'export' and status not in ('failed', 'cancelled')
       and (created_at at time zone 'utc')::date = v_day;
    if v_n >= 5 then return claude.refuse('daily_export_limit', 'five exports a day', jsonb_build_object('limit', 5)); end if;
    v_charge := case when v_model = 'claude-opus-5-5' then 15 else 10 end;
  else
    v_charge := 5;
  end if;
  if v_balance < v_charge then
    return claude.refuse('insufficient_credits', 'not enough credits', jsonb_build_object('needed_tenths', v_charge, 'balance_tenths', v_balance));
  end if;

  insert into public.claude_jobs (user_id, kind, job_type, parent_job_id, routed_model, model, status, low_balance, queued_reason,
                                  credits_tenths, est_cost_usd, reserved_month, reserved_day, input, started_at, client_request_id)
  values (p_user_id, p_kind, p_job_type, p_parent_job_id, p_model, v_model, v_status, v_low,
          case when v_status = 'queued' then 'low_balance' end, v_charge, v_est,
          case when v_status = 'running' then v_m.month end, case when v_status = 'running' then v_day end,
          p_input, case when v_status = 'running' then now() end, p_client_request_id)
  returning * into v_job;
  if v_charge > 0 then
    v_balance := claude.move_credits(p_user_id, 'charge', -v_charge, v_job.id, null, null, 'system', p_job_type);
  end if;
  if v_status = 'running' then
    update public.claude_spend_months set reserved_usd = reserved_usd + v_est, updated_at = now() where month = v_m.month;
    update public.claude_spend_days set reserved_usd = reserved_usd + v_est, updated_at = now() where day = v_day;
  end if;
  return jsonb_build_object('ok', true, 'job', claude.job_json(v_job), 'balance_tenths', v_balance);
end $$;

-- Records how a running job ended: replaces its reservation with the real cost, logs the usage
-- once, and refunds the customer's credits if it failed. Calling it again changes nothing.
create function public.server_claude_finish_job(p_token text, p_job_id uuid, p_ok boolean, p_model text, p_input_tokens integer,
                                                p_output_tokens integer, p_cache_creation_input_tokens integer,
                                                p_cache_read_input_tokens integer, p_cost_usd numeric, p_cost_estimated boolean,
                                                p_output text, p_error text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_job public.claude_jobs; v_month date;
begin
  perform claude.assert_token(p_token);
  if p_ok is null or p_cost_usd is null or p_cost_usd < 0 then raise exception 'outcome and cost are required' using errcode = '22023'; end if;
  select reserved_month into v_month from public.claude_jobs where id = p_job_id;
  if not found then raise exception 'job not found' using errcode = 'P0002'; end if;
  if v_month is not null then perform claude.lock_month(v_month); end if;
  select * into v_job from public.claude_jobs where id = p_job_id for update;
  if v_job.status <> 'running' then return jsonb_build_object('ok', true, 'already', true, 'job', claude.job_json(v_job)); end if;

  update public.claude_spend_months set reserved_usd = greatest(reserved_usd - v_job.est_cost_usd, 0),
         month_spend_usd = month_spend_usd + p_cost_usd, updated_at = now() where month = v_job.reserved_month;
  update public.claude_spend_days set reserved_usd = greatest(reserved_usd - v_job.est_cost_usd, 0),
         spend_usd = spend_usd + p_cost_usd, updated_at = now() where day = v_job.reserved_day;
  insert into public.claude_usage (job_id, user_id, model, input_tokens, output_tokens, cache_creation_input_tokens, cache_read_input_tokens,
                                   cost_usd, cost_estimated, outcome)
  values (v_job.id, v_job.user_id, coalesce(nullif(btrim(p_model), ''), v_job.model), greatest(coalesce(p_input_tokens, 0), 0),
          greatest(coalesce(p_output_tokens, 0), 0), greatest(coalesce(p_cache_creation_input_tokens, 0), 0),
          greatest(coalesce(p_cache_read_input_tokens, 0), 0), p_cost_usd, coalesce(p_cost_estimated, false),
          case when p_ok then 'succeeded' else 'failed' end);
  update public.claude_jobs set status = case when p_ok then 'succeeded' else 'failed' end, cost_usd = p_cost_usd,
         output = left(p_output, 200000), error = left(p_error, 2000), finished_at = now()
   where id = v_job.id returning * into v_job;
  if not p_ok and v_job.credits_tenths > 0 and not v_job.refunded then
    perform claude.move_credits(v_job.user_id, 'refund', v_job.credits_tenths, v_job.id, null, null, 'system', 'job failed');
    update public.claude_jobs set refunded = true where id = v_job.id returning * into v_job;
  end if;
  return jsonb_build_object('ok', true, 'job', claude.job_json(v_job));
end $$;

-- Starts queued jobs (oldest first) once the month is out of low-balance mode, while each still
-- fits under the ceiling and today's cap. Returns the jobs it started; the caller runs them.
create function public.server_claude_claim_queued(p_token text, p_limit integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_day date := claude.today();
  v_m public.claude_spend_months;
  v_state jsonb;
  v_job public.claude_jobs;
  v_out jsonb := '[]'::jsonb;
begin
  perform claude.assert_token(p_token);
  v_m := claude.lock_month(date_trunc('month', v_day)::date);
  insert into public.claude_spend_days (day) values (v_day) on conflict do nothing;
  for v_job in select * from public.claude_jobs where status = 'queued' order by created_at limit greatest(least(coalesce(p_limit, 5), 50), 0) for update loop
    select * into v_m from public.claude_spend_months where month = v_m.month;
    v_state := claude.state(v_m, v_day);
    exit when v_state->>'mode' <> 'normal';
    exit when v_m.month_spend_usd + v_m.reserved_usd + v_job.est_cost_usd > (v_state->>'ceiling_usd')::numeric;
    exit when (v_state->>'today_used_usd')::numeric + v_job.est_cost_usd > (v_state->>'daily_cap_usd')::numeric;
    update public.claude_jobs set status = 'running', queued_reason = null, reserved_month = v_m.month, reserved_day = v_day, started_at = now()
     where id = v_job.id returning * into v_job;
    update public.claude_spend_months set reserved_usd = reserved_usd + v_job.est_cost_usd, updated_at = now() where month = v_m.month;
    update public.claude_spend_days set reserved_usd = reserved_usd + v_job.est_cost_usd, updated_at = now() where day = v_day;
    v_out := v_out || jsonb_build_array(claude.job_json(v_job));
  end loop;
  return v_out;
end $$;

create function public.server_claude_job(p_token text, p_job_id uuid, p_user_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_job public.claude_jobs;
begin
  perform claude.assert_token(p_token);
  select * into v_job from public.claude_jobs where id = p_job_id and (p_user_id is null or user_id = p_user_id);
  if not found then return null; end if;
  return claude.job_json(v_job);
end $$;

create function public.server_claude_wallet(p_token text, p_user_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_day date := claude.today();
begin
  perform claude.assert_token(p_token);
  return jsonb_build_object(
    'balance_tenths', coalesce((select w.balance_tenths from public.claude_wallets w where w.user_id = p_user_id), 0),
    'exports_today', (select count(*) from public.claude_jobs j where j.user_id = p_user_id and j.job_type = 'export'
                        and j.status not in ('failed', 'cancelled') and (j.created_at at time zone 'utc')::date = v_day),
    'export_limit', 5);
end $$;

-- The governor's state right now (read-only; admission re-checks under the lock).
create function public.server_claude_governor(p_token text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_day date := claude.today(); v_m public.claude_spend_months;
begin
  perform claude.assert_token(p_token);
  select * into v_m from public.claude_spend_months where month = date_trunc('month', v_day)::date;
  if not found then v_m := row(date_trunc('month', v_day)::date, 0, 0, now())::public.claude_spend_months; end if;
  return claude.state(v_m, v_day);
end $$;

-- A paid plan's credits, once per payment reference.
create function public.server_claude_grant_plan(p_token text, p_user_id uuid, p_plan text, p_payment_ref text, p_actor text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_amount integer; v_balance bigint;
begin
  perform claude.assert_token(p_token);
  perform claude.assert_actor(p_actor, 'plan payment');
  v_amount := case p_plan when 'starter' then 50 when 'pro' then 300 end;
  if v_amount is null then raise exception 'unknown plan' using errcode = '22023'; end if;
  if p_payment_ref is null or char_length(btrim(p_payment_ref)) = 0 or char_length(p_payment_ref) > 200 then
    raise exception 'a payment reference is required' using errcode = '22023';
  end if;
  perform claude.lock_wallet(p_user_id);
  if exists (select 1 from public.claude_credit_ledger where entry = 'grant' and payment_ref = p_payment_ref) then
    return jsonb_build_object('ok', true, 'duplicate', true,
      'balance_tenths', (select balance_tenths from public.claude_wallets where user_id = p_user_id));
  end if;
  v_balance := claude.move_credits(p_user_id, 'grant', v_amount, null, p_plan, p_payment_ref, p_actor, 'plan payment');
  return jsonb_build_object('ok', true, 'duplicate', false, 'granted_tenths', v_amount, 'balance_tenths', v_balance);
end $$;

create function public.server_claude_admin_set_ceiling(p_token text, p_value numeric, p_actor text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  perform claude.assert_actor(p_actor, 'set the spend ceiling');
  if p_value is null or p_value <= 0 or p_value > 1000000 then raise exception 'the ceiling must be between 0 and 1,000,000 USD' using errcode = '22023'; end if;
  insert into public.claude_settings (key, value, updated_at, updated_by) values ('SPEND_CEILING_USD', round(p_value, 2)::text, now(), p_actor)
  on conflict (key) do update set value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by;
  return public.server_claude_governor(p_token);
end $$;

create function public.server_claude_admin_adjust(p_token text, p_user_id uuid, p_delta_tenths integer, p_actor text, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  perform claude.assert_actor(p_actor, p_reason);
  if p_delta_tenths is null or p_delta_tenths = 0 or abs(p_delta_tenths) > 100000 then raise exception 'a non-zero change is required' using errcode = '22023'; end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then raise exception 'user not found' using errcode = 'P0002'; end if;
  return jsonb_build_object('ok', true, 'balance_tenths', claude.move_credits(p_user_id, 'adjust', p_delta_tenths, null, null, null, p_actor, p_reason));
end $$;

-- Cancels a queued job and returns its credits.
create function public.server_claude_admin_cancel_job(p_token text, p_job_id uuid, p_actor text, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_job public.claude_jobs;
begin
  perform claude.assert_token(p_token);
  perform claude.assert_actor(p_actor, p_reason);
  select * into v_job from public.claude_jobs where id = p_job_id for update;
  if not found then raise exception 'job not found' using errcode = 'P0002'; end if;
  if v_job.status <> 'queued' then raise exception 'only a queued job can be cancelled' using errcode = '22023'; end if;
  update public.claude_jobs set status = 'cancelled', error = left(p_reason, 2000), finished_at = now() where id = v_job.id returning * into v_job;
  if v_job.credits_tenths > 0 then
    perform claude.move_credits(v_job.user_id, 'refund', v_job.credits_tenths, v_job.id, null, null, p_actor, p_reason);
    update public.claude_jobs set refunded = true where id = v_job.id returning * into v_job;
  end if;
  return jsonb_build_object('ok', true, 'job', claude.job_json(v_job));
end $$;

create function public.server_claude_admin_overview(p_token text, p_limit integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_month date := date_trunc('month', claude.today())::date;
begin
  perform claude.assert_token(p_token);
  return jsonb_build_object(
    'governor', public.server_claude_governor(p_token),
    'ceiling_updated', (select jsonb_build_object('at', s.updated_at, 'by', s.updated_by) from public.claude_settings s where s.key = 'SPEND_CEILING_USD'),
    'by_model', coalesce((select jsonb_agg(x order by x->>'model') from (
        select jsonb_build_object('model', u.model, 'jobs', count(*), 'cost_usd', sum(u.cost_usd), 'input_tokens', sum(u.input_tokens),
               'output_tokens', sum(u.output_tokens), 'cache_read_input_tokens', sum(u.cache_read_input_tokens),
               'cache_creation_input_tokens', sum(u.cache_creation_input_tokens)) x
          from public.claude_usage u where u.created_at >= v_month group by u.model) m), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(r) from (
        select u.created_at, u.job_id, p.email, j.kind, j.job_type, u.model, u.input_tokens, u.output_tokens,
               u.cache_creation_input_tokens, u.cache_read_input_tokens, u.cost_usd, u.cost_estimated, u.outcome
          from public.claude_usage u join public.claude_jobs j on j.id = u.job_id left join public.profiles p on p.id = u.user_id
         order by u.created_at desc limit greatest(least(coalesce(p_limit, 50), 200), 1)) r), '[]'::jsonb),
    'open', coalesce((select jsonb_agg(o) from (
        select j.id, j.status, j.kind, j.job_type, j.model, j.est_cost_usd, j.credits_tenths, j.created_at, j.started_at, p.email,
               (j.status = 'running' and j.started_at < now() - interval '15 minutes') as stuck
          from public.claude_jobs j left join public.profiles p on p.id = j.user_id
         where j.status in ('queued', 'running') order by j.created_at limit 200) o), '[]'::jsonb));
end $$;

-- A chat is an export and its revisions, oldest first (the customer's own only).
create function public.server_claude_thread(p_token text, p_user_id uuid, p_export_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  if not exists (select 1 from public.claude_jobs where id = p_export_id and user_id = p_user_id and job_type = 'export') then return null; end if;
  return (select jsonb_agg(claude.job_json(j) order by j.created_at)
            from public.claude_jobs j where j.id = p_export_id or (j.parent_job_id = p_export_id and j.job_type = 'revision'));
end $$;

-- The customer's chats (exports), newest first.
create function public.server_claude_chats(p_token text, p_user_id uuid, p_limit integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  return coalesce((select jsonb_agg(x order by x->>'created_at' desc) from (
    select jsonb_build_object('id', j.id, 'title', left(j.input->>'prompt', 70), 'created_at', j.created_at) x
      from public.claude_jobs j where j.user_id = p_user_id and j.job_type = 'export'
     order by j.created_at desc limit greatest(least(coalesce(p_limit, 50), 100), 1)) t), '[]'::jsonb);
end $$;

-- ── Permissions ─────────────────────────────────────────────────────────────
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'claude' loop
    execute format('revoke all on function %s from public', f.sig);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on function %s from anon, authenticated', f.sig); end if;
  end loop;
  -- Token-gated entry points: callable with the publishable key, useless without ERA_SERVER_TOKEN.
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname like 'server\_claude\_%' loop
    execute format('revoke all on function %s from public', f.sig);
    execute format('grant execute on function %s to anon, authenticated', f.sig);
  end loop;
end $$;
do $$ begin if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on schema claude from anon, authenticated; end if; end $$;
