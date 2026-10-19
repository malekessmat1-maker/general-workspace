-- Bring-your-own key, per-plan daily export limits, and the studio on the same credits.
--
-- Applied to production 2026-10-19 with the owner's approval, in parts (SQL editor for server_claude_byok_delete).
--
-- 1. BYOK (Sequence, Feature, Studio): a customer saves their own Anthropic API key. The app encrypts it
--    (AES-256-GCM, key in BYOK_ENCRYPTION_KEY) before it reaches the database; only ciphertext and the
--    last four characters are stored. A job run on the customer's key costs 0 credits, is outside the
--    spend governor (no ceiling, low-balance mode, daily cap or reservation) and outside the daily
--    export limit. It is still recorded in claude_jobs and claude_usage, marked byok.
-- 2. Daily export limits by plan: Take 3, Scene 5, Sequence 10, Feature 25, Studio 60. An account
--    without a plan (credits added by hand only) gets 3. The plan is the live billing subscription
--    (trialing, active or past due), else the plan of a Claude plan grant in the last 35 days.
-- 3. The studio (/create, the manual production queue) charges the same Claude wallet at the same
--    costs: 1 credit a video, 1.5 for hybrid, full motion and motion graphics from a prompt. The old
--    per-minute studio credits are retired; every remaining balance was a free sign-up bonus, so
--    none converts (owner decision, 2026-10-19: convert by money paid).

-- ── Plans and limits ───────────────────────────────────────────────────────

create function claude.current_plan(p_user_id uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select s.plan_id from billing.subscriptions s
      where s.user_id = p_user_id and s.status in ('trialing', 'active', 'past_due')
        and s.plan_id in ('take', 'scene', 'sequence', 'feature', 'studio')
      order by s.updated_at desc limit 1),
    (select l.plan from public.claude_credit_ledger l
      where l.user_id = p_user_id and l.entry = 'grant' and l.created_at > now() - interval '35 days'
      order by l.created_at desc limit 1))
$$;

create function claude.export_limit(p_plan text) returns integer
language sql immutable set search_path = '' as $$
  select case p_plan when 'take' then 3 when 'scene' then 5 when 'sequence' then 10
                     when 'feature' then 25 when 'studio' then 60 else 3 end
$$;

create function claude.byok_plan(p_plan text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(p_plan in ('sequence', 'feature', 'studio'), false)
$$;

-- ── BYOK keys ──────────────────────────────────────────────────────────────

create table public.claude_byok_keys (
  user_id    uuid primary key references public.profiles(id) on delete cascade,
  ciphertext text not null check (char_length(ciphertext) between 40 and 2000),
  hint       text not null check (hint ~ '^[A-Za-z0-9_-]{4}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.claude_byok_keys enable row level security;
revoke all on public.claude_byok_keys from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on public.claude_byok_keys from anon, authenticated; end if;
end $$;

alter table public.claude_jobs add column byok boolean not null default false;
-- A BYOK job runs without a reservation; every other running job still needs one.
do $$
declare c text;
begin
  select conname into c from pg_constraint where conrelid = 'public.claude_jobs'::regclass and contype = 'c'
     and pg_get_constraintdef(oid) like '%reserved_month IS NOT NULL%';
  execute format('alter table public.claude_jobs drop constraint %I', c);
end $$;
alter table public.claude_jobs add constraint claude_jobs_running_reserved
  check (status <> 'running' or byok or (reserved_month is not null and reserved_day is not null));
alter table public.claude_jobs add constraint claude_jobs_byok_free check (not byok or credits_tenths = 0);

create or replace function claude.job_json(j public.claude_jobs) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', j.id, 'user_id', j.user_id, 'kind', j.kind, 'job_type', j.job_type, 'parent_job_id', j.parent_job_id,
    'routed_model', j.routed_model, 'model', j.model, 'status', j.status, 'low_balance', j.low_balance, 'queued_reason', j.queued_reason,
    'credits_tenths', j.credits_tenths, 'refunded', j.refunded, 'est_cost_usd', j.est_cost_usd, 'cost_usd', j.cost_usd,
    'input', j.input, 'output', j.output, 'error', j.error, 'created_at', j.created_at, 'started_at', j.started_at, 'finished_at', j.finished_at,
    'byok', j.byok)
$$;

-- Saves (or replaces) the encrypted key. Only on Sequence and up.
create function public.server_claude_byok_save(p_token text, p_user_id uuid, p_ciphertext text, p_hint text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_plan text;
begin
  perform claude.assert_token(p_token);
  v_plan := claude.current_plan(p_user_id);
  if not claude.byok_plan(v_plan) then return claude.refuse('plan_required', 'your own key needs Sequence or above'); end if;
  insert into public.claude_byok_keys (user_id, ciphertext, hint) values (p_user_id, p_ciphertext, p_hint)
  on conflict (user_id) do update set ciphertext = excluded.ciphertext, hint = excluded.hint, updated_at = now();
  return jsonb_build_object('ok', true, 'hint', p_hint);
end $$;

create function public.server_claude_byok_delete(p_token text, p_user_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  delete from public.claude_byok_keys where user_id = p_user_id;
  return jsonb_build_object('ok', true);
end $$;

-- The encrypted key for a job (server only). usable is false when the plan no longer includes BYOK.
create function public.server_claude_byok_get(p_token text, p_user_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare k public.claude_byok_keys;
begin
  perform claude.assert_token(p_token);
  select * into k from public.claude_byok_keys where user_id = p_user_id;
  if not found then return null; end if;
  return jsonb_build_object('ciphertext', k.ciphertext, 'hint', k.hint, 'usable', claude.byok_plan(claude.current_plan(p_user_id)));
end $$;

-- ── Admission ──────────────────────────────────────────────────────────────

-- The previous signature is retired (renamed into the private schema, no grants), not dropped.
alter function public.server_claude_start_job(text, uuid, text, text, uuid, text, jsonb, boolean, jsonb, text) rename to retired_start_job_v1;
alter function public.retired_start_job_v1(text, uuid, text, text, uuid, text, jsonb, boolean, jsonb, text) set schema claude;

create function public.server_claude_start_job(p_token text, p_user_id uuid, p_kind text, p_job_type text, p_parent_job_id uuid,
                                               p_model text, p_est jsonb, p_allow_downgrade boolean, p_input jsonb,
                                               p_client_request_id text default null, p_byok boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_day date := claude.today();
  v_m public.claude_spend_months;
  v_state jsonb;
  v_ceiling numeric;
  v_used numeric;
  v_low boolean := false;
  v_model text := p_model;
  v_status text := 'running';
  v_est numeric;
  v_charge integer;
  v_parent public.claude_jobs;
  v_n integer;
  v_limit integer;
  v_balance bigint;
  v_job public.claude_jobs;
  v_byok boolean := coalesce(p_byok, false);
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

  if p_client_request_id is not null then
    select * into v_job from public.claude_jobs where user_id = p_user_id and client_request_id = p_client_request_id;
    if found then
      return jsonb_build_object('ok', true, 'duplicate', true, 'job', claude.job_json(v_job),
        'balance_tenths', coalesce((select w.balance_tenths from public.claude_wallets w where w.user_id = p_user_id), 0));
    end if;
  end if;

  if v_byok then
    -- The customer's own key: their plan must include it, and Era's governor is not involved.
    if not exists (select 1 from public.claude_byok_keys where user_id = p_user_id) or not claude.byok_plan(claude.current_plan(p_user_id)) then
      return claude.refuse('byok_unavailable', 'your own key needs Sequence or above and a saved key');
    end if;
  else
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
  end if;
  v_est := case when jsonb_typeof(p_est->v_model) = 'number' then (p_est->>v_model)::numeric end;
  if v_est is null or v_est < 0 then raise exception 'a cost estimate for % is required', v_model using errcode = '22023'; end if;
  if not v_byok and v_status = 'running' then
    if v_used + v_est > v_ceiling then return claude.refuse('high_demand', 'ceiling_reached'); end if;
    if (v_state->>'today_used_usd')::numeric + v_est > (v_state->>'daily_cap_usd')::numeric then
      return claude.refuse('high_demand', 'daily_cap');
    end if;
  end if;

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
    if not v_byok then
      v_limit := claude.export_limit(claude.current_plan(p_user_id));
      select count(*) into v_n from public.claude_jobs
       where user_id = p_user_id and job_type = 'export' and not byok and status not in ('failed', 'cancelled')
         and (created_at at time zone 'utc')::date = v_day;
      if v_n >= v_limit then
        return claude.refuse('daily_export_limit', 'daily export limit reached', jsonb_build_object('limit', v_limit));
      end if;
    end if;
    v_charge := case when v_model = 'claude-opus-5-5' then 15 else 10 end;
  else
    v_charge := 5;
  end if;
  if v_byok then v_charge := 0; end if;
  if v_balance < v_charge then
    return claude.refuse('insufficient_credits', 'not enough credits', jsonb_build_object('needed_tenths', v_charge, 'balance_tenths', v_balance));
  end if;

  insert into public.claude_jobs (user_id, kind, job_type, parent_job_id, routed_model, model, status, low_balance, queued_reason,
                                  credits_tenths, est_cost_usd, reserved_month, reserved_day, input, started_at, client_request_id, byok)
  values (p_user_id, p_kind, p_job_type, p_parent_job_id, p_model, v_model, v_status, v_low,
          case when v_status = 'queued' then 'low_balance' end, v_charge, v_est,
          case when v_status = 'running' and not v_byok then v_m.month end, case when v_status = 'running' and not v_byok then v_day end,
          p_input, case when v_status = 'running' then now() end, p_client_request_id, v_byok)
  returning * into v_job;
  if v_charge > 0 then
    v_balance := claude.move_credits(p_user_id, 'charge', -v_charge, v_job.id, null, null, 'system', p_job_type);
  end if;
  if v_status = 'running' and not v_byok then
    update public.claude_spend_months set reserved_usd = reserved_usd + v_est, updated_at = now() where month = v_m.month;
    update public.claude_spend_days set reserved_usd = reserved_usd + v_est, updated_at = now() where day = v_day;
  end if;
  return jsonb_build_object('ok', true, 'job', claude.job_json(v_job), 'balance_tenths', v_balance);
end $$;

create or replace function public.server_claude_wallet(p_token text, p_user_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_day date := claude.today(); v_plan text := claude.current_plan(p_user_id); k public.claude_byok_keys;
begin
  perform claude.assert_token(p_token);
  select * into k from public.claude_byok_keys where user_id = p_user_id;
  return jsonb_build_object(
    'balance_tenths', coalesce((select w.balance_tenths from public.claude_wallets w where w.user_id = p_user_id), 0),
    'plan_tenths', coalesce((select w.plan_tenths from public.claude_wallets w where w.user_id = p_user_id), 0),
    'plan', v_plan,
    'exports_today', (select count(*) from public.claude_jobs j where j.user_id = p_user_id and j.job_type = 'export' and not j.byok
                        and j.status not in ('failed', 'cancelled') and (j.created_at at time zone 'utc')::date = v_day),
    'export_limit', claude.export_limit(v_plan),
    'byok', jsonb_build_object('allowed', claude.byok_plan(v_plan), 'saved', k.user_id is not null, 'hint', k.hint));
end $$;

-- BYOK calls are the customer's spend, so the operator view leaves them out of Era's totals.
create or replace function public.server_claude_admin_overview(p_token text, p_limit integer)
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
          from public.claude_usage u join public.claude_jobs j on j.id = u.job_id
         where u.created_at >= v_month and not j.byok group by u.model) m), '[]'::jsonb),
    'byok_jobs_this_month', (select count(*) from public.claude_jobs j where j.byok and j.created_at >= v_month),
    'recent', coalesce((select jsonb_agg(r) from (
        select u.created_at, u.job_id, p.email, j.kind, j.job_type, u.model, u.input_tokens, u.output_tokens,
               u.cache_creation_input_tokens, u.cache_read_input_tokens, u.cost_usd, u.cost_estimated, u.outcome, j.byok
          from public.claude_usage u join public.claude_jobs j on j.id = u.job_id left join public.profiles p on p.id = u.user_id
         order by u.created_at desc limit greatest(least(coalesce(p_limit, 50), 200), 1)) r), '[]'::jsonb),
    'open', coalesce((select jsonb_agg(o) from (
        select j.id, j.status, j.kind, j.job_type, j.model, j.est_cost_usd, j.credits_tenths, j.created_at, j.started_at, p.email,
               (j.status = 'running' and j.started_at < now() - interval '15 minutes') as stuck
          from public.claude_jobs j left join public.profiles p on p.id = j.user_id
         where j.status in ('queued', 'running') order by j.created_at limit 200) o), '[]'::jsonb));
end $$;

-- ── The studio on the same credits ─────────────────────────────────────────

alter table public.claude_credit_ledger add column project_ref text check (char_length(project_ref) <= 40);
alter table public.claude_credit_ledger drop constraint claude_credit_ledger_entry_check;
alter table public.claude_credit_ledger add constraint claude_credit_ledger_entry_check
  check (entry in ('grant', 'charge', 'refund', 'adjust', 'expire', 'revoke', 'project'));
alter table public.claude_credit_ledger add constraint claude_credit_ledger_project_ref
  check (entry <> 'project' or project_ref is not null);
create unique index claude_ledger_project_once on public.claude_credit_ledger (project_ref) where entry = 'project';
alter table public.projects add column credits_tenths integer check (credits_tenths >= 0);

-- Same signature; p_credits is now in tenths of a Claude credit and is charged to the Claude wallet.
-- Unlimited (admin) accounts are still not charged. The old studio ledger is no longer written.
create or replace function public.server_create_project(p_token text, p_user_id uuid, p_ref text, p_mode text, p_title text, p_prompt text,
                                                        p_look_id text, p_aspect text, p_duration integer, p_brief jsonb, p_files jsonb, p_credits integer)
returns json language plpgsql security definer set search_path = '' as $$
declare v_profile public.profiles; v_w public.claude_wallets; v_balance bigint; v_charge integer;
begin
  perform claude.assert_token(p_token);
  if p_credits is null or p_credits < 0 or p_credits > 1000 then raise exception 'invalid credits' using errcode = '22023'; end if;
  select * into v_profile from public.profiles where id = p_user_id for update;
  if not found then raise exception 'no profile'; end if;
  v_charge := case when v_profile.unlimited then 0 else p_credits end;
  v_w := claude.lock_wallet(p_user_id);
  v_balance := v_w.balance_tenths;
  if v_balance < v_charge then
    return json_build_object('ok', false, 'error', 'insufficient_credits', 'balance_tenths', v_balance, 'required_tenths', v_charge);
  end if;
  insert into public.projects (ref, user_id, mode, title, prompt, look_id, aspect, duration_seconds, brief, files, credits, credits_tenths, priority)
  values (p_ref, p_user_id, p_mode, p_title, p_prompt, p_look_id, p_aspect, p_duration, p_brief, coalesce(p_files, '[]'::jsonb),
          0, v_charge, v_profile.priority or v_profile.unlimited);
  if v_charge > 0 then
    -- Like a job charge: plan credits are spent first.
    v_balance := v_balance - v_charge;
    update public.claude_wallets set balance_tenths = v_balance, plan_tenths = least(greatest(plan_tenths - v_charge, 0), v_balance), updated_at = now()
     where user_id = p_user_id;
    insert into public.claude_credit_ledger (user_id, entry, delta_tenths, balance_after, project_ref, actor, reason)
    values (p_user_id, 'project', -v_charge, v_balance, p_ref, 'system', 'studio project');
  end if;
  return json_build_object('ok', true, 'ref', p_ref, 'charged_tenths', v_charge,
    'balance_tenths', case when v_profile.unlimited then null else v_balance end);
end $$;

-- The customer's Claude credit history, newest first.
create function public.server_claude_history(p_token text, p_user_id uuid, p_limit integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  return coalesce((select jsonb_agg(x) from (
    select l.id, l.entry, l.delta_tenths, l.balance_after, l.plan, l.project_ref, l.job_id, l.reason, l.created_at
      from public.claude_credit_ledger l where l.user_id = p_user_id
     order by l.id desc limit greatest(least(coalesce(p_limit, 50), 200), 1)) x), '[]'::jsonb);
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'claude' loop
    execute format('revoke all on function %s from public', f.sig);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on function %s from anon, authenticated', f.sig); end if;
  end loop;
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('server_claude_start_job', 'server_claude_wallet', 'server_claude_admin_overview',
              'server_claude_byok_save', 'server_claude_byok_delete', 'server_claude_byok_get', 'server_claude_history', 'server_create_project') loop
    execute format('revoke all on function %s from public', f.sig);
    execute format('grant execute on function %s to anon, authenticated', f.sig);
  end loop;
end $$;
