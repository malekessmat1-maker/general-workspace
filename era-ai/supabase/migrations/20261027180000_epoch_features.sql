-- Epoch features on top of the Epoch switch (docs/claude/README.md, "Epoch features").
--
-- NOT APPLIED. Written 2026-10-27 on branch era/epoch-features for the owner to review and apply (preview first).
-- Nothing in the app reads these objects unless EPOCH_API_URL and EPOCH_SERVICE_TOKEN are set, so the code is safe to
-- deploy before this migration; the features stay off (and say nothing) until it is applied.
--
--   * profiles.epoch_features: a customer's feature override (null = follow EPOCH_FEATURES). Set on /admin/epoch.
--   * public.epoch_jobs: Era's record of each voice, speech, dub and export job it started on Epoch, with the credits
--     it charged. Server functions only; clients can't read or write it.
--   * public.epoch_webhook_events: Epoch-Event-Id of every webhook handled, so a repeated delivery changes nothing.
--   * claude_credit_ledger gets entries 'epoch' (a charge) and 'epoch_refund' (a failed job's credits back), once per
--     job (unique indexes), on the same wallet as VIVI jobs and studio projects. Unlimited (admin) accounts pay 0; a
--     blocked payment (claude.payment_blocked) stops new paid jobs, like VIVI jobs.
--
-- Same patterns as the earlier migrations: RLS on with no policies, functions security definer with search_path '',
-- every public function checks ERA_SERVER_TOKEN (claude.assert_token) first.

-- ── Feature override ─────────────────────────────────────────────────────────

alter table public.profiles add column if not exists epoch_features text[]
  check (epoch_features is null or epoch_features <@ array['voice', 'dub', 'lipsync', 'languages', 'export']::text[]);

-- ── Jobs ─────────────────────────────────────────────────────────────────────

create table if not exists public.epoch_jobs (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles (id) on delete cascade,
  kind              text not null check (kind in ('voice', 'speech', 'dub', 'export')),
  status            text not null default 'preparing' check (status in ('preparing', 'running', 'succeeded', 'failed')),
  epoch_job_id      text unique check (char_length(epoch_job_id) <= 80),
  source_job_id     uuid references public.claude_jobs (id) on delete set null,
  voice_id          integer check (voice_id > 0),
  params            jsonb not null default '{}'::jsonb check (jsonb_typeof(params) = 'object' and pg_column_size(params) <= 40000),
  credits_tenths    integer not null default 0 check (credits_tenths >= 0 and credits_tenths <= 2000),
  refunded          boolean not null default false,
  result            jsonb check (result is null or pg_column_size(result) <= 20000),
  error             text check (char_length(error) <= 500),
  progress          real check (progress is null or (progress >= 0 and progress <= 1)),
  client_request_id text check (client_request_id ~ '^[A-Za-z0-9_-]{8,80}$'),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  finished_at       timestamptz,
  check ((status in ('succeeded', 'failed')) = (finished_at is not null)),
  check (not refunded or status = 'failed')
);
create index if not exists epoch_jobs_user on public.epoch_jobs (user_id, created_at desc);
create index if not exists epoch_jobs_source on public.epoch_jobs (source_job_id) where source_job_id is not null;
create index if not exists epoch_jobs_open on public.epoch_jobs (created_at) where status in ('preparing', 'running');
create unique index if not exists epoch_jobs_request_once on public.epoch_jobs (user_id, client_request_id) where client_request_id is not null;
alter table public.epoch_jobs enable row level security;
revoke all on public.epoch_jobs from anon, authenticated;

create table if not exists public.epoch_webhook_events (
  event_id     text primary key check (char_length(event_id) between 1 and 120),
  type         text not null check (char_length(type) <= 80),
  epoch_job_id text check (char_length(epoch_job_id) <= 80),
  matched      boolean not null default false,
  received_at  timestamptz not null default now()
);
create index if not exists epoch_webhook_events_received on public.epoch_webhook_events (received_at);
alter table public.epoch_webhook_events enable row level security;
revoke all on public.epoch_webhook_events from anon, authenticated;

-- ── Ledger entries ───────────────────────────────────────────────────────────

alter table public.claude_credit_ledger add column if not exists epoch_job_id uuid references public.epoch_jobs (id);
alter table public.claude_credit_ledger drop constraint claude_credit_ledger_entry_check;
alter table public.claude_credit_ledger add constraint claude_credit_ledger_entry_check
  check (entry in ('grant', 'charge', 'refund', 'adjust', 'expire', 'revoke', 'project', 'epoch', 'epoch_refund'));
alter table public.claude_credit_ledger add constraint claude_credit_ledger_epoch_job
  check (entry not in ('epoch', 'epoch_refund') or epoch_job_id is not null);
create unique index if not exists claude_ledger_epoch_once on public.claude_credit_ledger (epoch_job_id) where entry = 'epoch';
create unique index if not exists claude_ledger_epoch_refund_once on public.claude_credit_ledger (epoch_job_id) where entry = 'epoch_refund';

-- ── Internal helpers (schema claude: no grants) ──────────────────────────────

-- Finishes a job once. A failed job's charge is refunded once (plan credits first, as move_credits does for refunds).
create or replace function claude.epoch_gen_finish(p_id uuid, p_status text, p_result jsonb, p_error text)
returns public.epoch_jobs language plpgsql security definer set search_path = '' as $$
declare v_job public.epoch_jobs; v_w public.claude_wallets; v_after bigint;
begin
  if p_status not in ('succeeded', 'failed') then raise exception 'invalid status' using errcode = '22023'; end if;
  select * into v_job from public.epoch_jobs where id = p_id for update;
  if not found then return null; end if;
  if v_job.status in ('succeeded', 'failed') then return v_job; end if;  -- already final: nothing changes
  update public.epoch_jobs
     set status = p_status, result = case when p_status = 'succeeded' then p_result else result end,
         error = case when p_status = 'failed' then left(coalesce(p_error, 'failed'), 500) else null end,
         progress = case when p_status = 'succeeded' then 1 else progress end,
         finished_at = now(), updated_at = now()
   where id = p_id returning * into v_job;
  if p_status = 'failed' and v_job.credits_tenths > 0 and not v_job.refunded
     and exists (select 1 from public.claude_credit_ledger where entry = 'epoch' and epoch_job_id = v_job.id)
     and not exists (select 1 from public.claude_credit_ledger where entry = 'epoch_refund' and epoch_job_id = v_job.id) then
    v_w := claude.lock_wallet(v_job.user_id);
    v_after := v_w.balance_tenths + v_job.credits_tenths;
    update public.claude_wallets set balance_tenths = v_after,
           plan_tenths = least(v_w.plan_tenths + v_job.credits_tenths, v_after), updated_at = now()
     where user_id = v_job.user_id;
    insert into public.claude_credit_ledger (user_id, entry, delta_tenths, balance_after, epoch_job_id, actor, reason)
    values (v_job.user_id, 'epoch_refund', v_job.credits_tenths, v_after, v_job.id, 'system', 'Epoch ' || v_job.kind || ' failed');
    update public.epoch_jobs set refunded = true where id = v_job.id returning * into v_job;
  end if;
  return v_job;
end $$;
revoke all on function claude.epoch_gen_finish(uuid, text, jsonb, text) from public;

-- ── Server functions (ERA_SERVER_TOKEN) ──────────────────────────────────────

-- A customer's Epoch mode and feature override (null = the env defaults).
create or replace function public.server_epoch_user(p_token text, p_user_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  return (select jsonb_build_object('mode', epoch_mode, 'features', to_jsonb(epoch_features)) from public.profiles where id = p_user_id);
end $$;

create or replace function public.server_epoch_set_features(p_token text, p_user_id uuid, p_features text[])
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  if p_features is not null and not (p_features <@ array['voice', 'dub', 'lipsync', 'languages', 'export']::text[]) then
    raise exception 'invalid feature' using errcode = '22023';
  end if;
  -- null follows EPOCH_FEATURES again; an empty list means "none" for this customer
  update public.profiles
     set epoch_features = case when p_features is null then null
                               else coalesce((select array_agg(distinct f order by f) from unnest(p_features) f), '{}'::text[]) end
   where id = p_user_id;
  if not found then raise exception 'user not found' using errcode = 'P0002'; end if;
end $$;

-- Starts a job and charges it in one transaction. A repeated client_request_id returns the job it already made.
create or replace function public.server_epoch_gen_start(p_token text, p_user_id uuid, p_kind text, p_credits integer, p_params jsonb,
                                                         p_source_job_id uuid, p_voice_id integer, p_client_request_id text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_profile public.profiles; v_w public.claude_wallets; v_job public.epoch_jobs; v_charge integer; v_after bigint;
begin
  perform claude.assert_token(p_token);
  if p_kind not in ('voice', 'speech', 'dub', 'export') then raise exception 'invalid kind' using errcode = '22023'; end if;
  if p_credits is null or p_credits < 0 or p_credits > 2000 then raise exception 'invalid credits' using errcode = '22023'; end if;
  if p_client_request_id is not null then
    select * into v_job from public.epoch_jobs where user_id = p_user_id and client_request_id = p_client_request_id;
    if found then return jsonb_build_object('ok', true, 'duplicate', true, 'job', to_jsonb(v_job)); end if;
  end if;
  if p_source_job_id is not null and not exists (select 1 from public.claude_jobs where id = p_source_job_id and user_id = p_user_id) then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  select * into v_profile from public.profiles where id = p_user_id for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  v_charge := case when v_profile.unlimited then 0 else p_credits end;
  if v_charge > 0 and claude.payment_blocked(p_user_id) then return jsonb_build_object('ok', false, 'error', 'payment_past_due'); end if;
  v_w := claude.lock_wallet(p_user_id);
  if v_w.balance_tenths < v_charge then
    return jsonb_build_object('ok', false, 'error', 'insufficient_credits', 'balance_tenths', v_w.balance_tenths, 'required_tenths', v_charge);
  end if;
  insert into public.epoch_jobs (user_id, kind, credits_tenths, params, source_job_id, voice_id, client_request_id)
  values (p_user_id, p_kind, v_charge, coalesce(p_params, '{}'::jsonb), p_source_job_id, p_voice_id, p_client_request_id)
  returning * into v_job;
  if v_charge > 0 then
    -- Like a job charge: plan credits are spent first.
    v_after := v_w.balance_tenths - v_charge;
    update public.claude_wallets set balance_tenths = v_after, plan_tenths = least(greatest(plan_tenths - v_charge, 0), v_after), updated_at = now()
     where user_id = p_user_id;
    insert into public.claude_credit_ledger (user_id, entry, delta_tenths, balance_after, epoch_job_id, actor, reason)
    values (p_user_id, 'epoch', -v_charge, v_after, v_job.id, 'system', 'Epoch ' || p_kind);
  end if;
  return jsonb_build_object('ok', true, 'job', to_jsonb(v_job),
    'balance_tenths', case when v_profile.unlimited then null else coalesce(v_after, v_w.balance_tenths) end);
end $$;

create or replace function public.server_epoch_gen_submitted(p_token text, p_id uuid, p_epoch_job_id text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  update public.epoch_jobs set status = 'running', epoch_job_id = p_epoch_job_id, updated_at = now()
   where id = p_id and status = 'preparing';
end $$;

create or replace function public.server_epoch_gen_finish(p_token text, p_id uuid, p_status text, p_result jsonb, p_error text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_job public.epoch_jobs;
begin
  perform claude.assert_token(p_token);
  v_job := claude.epoch_gen_finish(p_id, p_status, p_result, p_error);
  return case when v_job.id is null then null else to_jsonb(v_job) end;
end $$;

create or replace function public.server_epoch_gen_progress(p_token text, p_id uuid, p_progress real)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  update public.epoch_jobs set progress = case when p_progress between 0 and 1 then p_progress else progress end, updated_at = now()
   where id = p_id and status = 'running';
end $$;

-- Reads are always scoped to the owner: another customer's job id reads as null / isn't listed.
create or replace function public.server_epoch_gen_get(p_token text, p_user_id uuid, p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  return (select to_jsonb(j) from public.epoch_jobs j where j.id = p_id and j.user_id = p_user_id);
end $$;

create or replace function public.server_epoch_gen_list(p_token text, p_user_id uuid, p_source_job_id uuid, p_kind text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  return coalesce((select jsonb_agg(to_jsonb(j) order by j.created_at desc) from (
      select * from public.epoch_jobs j
       where j.user_id = p_user_id
         and (p_source_job_id is null or j.source_job_id = p_source_job_id)
         and (p_kind is null or j.kind = p_kind)
       order by j.created_at desc limit 50) j), '[]'::jsonb);
end $$;

-- A verified webhook event: recorded and applied in one transaction, once per event id. The job is found by Epoch's
-- job id only; the event's user_id (Epoch's Era-wide endpoint sends it) never picks a user: when it's given and isn't
-- the job's owner, nothing is applied ('mismatch').
create or replace function public.server_epoch_gen_event(p_token text, p_event_id text, p_type text, p_epoch_job_id text, p_status text,
                                                         p_result jsonb, p_error text, p_progress real, p_user_id text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_owner uuid;
begin
  perform claude.assert_token(p_token);
  insert into public.epoch_webhook_events (event_id, type, epoch_job_id) values (p_event_id, p_type, p_epoch_job_id)
  on conflict (event_id) do nothing;
  if not found then return jsonb_build_object('duplicate', true, 'matched', false); end if;
  if p_epoch_job_id is null or p_status is null then return jsonb_build_object('duplicate', false, 'matched', false); end if;
  select id, user_id into v_id, v_owner from public.epoch_jobs where epoch_job_id = p_epoch_job_id;
  if v_id is null then return jsonb_build_object('duplicate', false, 'matched', false); end if;
  if p_user_id is not null and v_owner::text <> p_user_id then
    return jsonb_build_object('duplicate', false, 'matched', false, 'mismatch', true);
  end if;
  perform claude.epoch_gen_finish(v_id, p_status, p_result, p_error);
  update public.epoch_webhook_events set matched = true where event_id = p_event_id;
  return jsonb_build_object('duplicate', false, 'matched', true);
end $$;

-- Webhook ids are kept 30 days (Epoch keeps its event history as long, so older repeats can't arrive).
create or replace function public.server_epoch_prune_events(p_token text)
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  perform claude.assert_token(p_token);
  delete from public.epoch_webhook_events where received_at < now() - interval '31 days';
  get diagnostics n = row_count;
  return n;
end $$;

-- The customer's credit history now shows Epoch charges and refunds too (same columns as before, plus epoch_job_id).
create or replace function public.server_claude_history(p_token text, p_user_id uuid, p_limit integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  return coalesce((select jsonb_agg(x) from (
    select l.id, l.entry, l.delta_tenths, l.balance_after, l.plan, l.project_ref, l.job_id, l.epoch_job_id, l.reason, l.created_at
      from public.claude_credit_ledger l where l.user_id = p_user_id
     order by l.id desc limit greatest(least(coalesce(p_limit, 50), 200), 1)) x), '[]'::jsonb);
end $$;

do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and (p.proname like 'server\_epoch\_%' or p.proname = 'server_claude_history') loop
    execute format('revoke all on function %s from public', f.sig);
    execute format('grant execute on function %s to anon, authenticated', f.sig);
  end loop;
end $$;
