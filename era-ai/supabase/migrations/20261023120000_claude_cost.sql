-- Cost optimisation for Claude studio jobs.
-- Applied to Supabase project hwodwdsotsjhkgrwyjno on 2026-10-24.
--
-- Applied after 20261020120000_stripe_billing.sql (which moved the admission function to
-- claude.start_job_admit) and 20261022120000_claude_renders.sql.
--
-- 1. Plan credits per paid month: Take 10 · Scene 24 · Sequence 64 · Feature 200 · Studio 540 (tenths
--    below). Months already granted are unchanged; renewals and new plans grant the new amounts.
-- 2. A change after the first two free per export costs 0.5 credit (was 0.3).
-- 3. Preview stills from the transcription sandbox are kept with the transcript (previews).
-- 4. Cost per export for /admin/claude.

-- ── 1. Plan credits ──────────────────────────────────────────────────────────

create or replace function claude.plan_tenths(p_plan text) returns integer
language sql immutable set search_path = '' as $$
  select case p_plan when 'take' then 100 when 'scene' then 240 when 'sequence' then 640
                     when 'feature' then 2000 when 'studio' then 5400 end
$$;

-- ── 2. Revisions at 0.5 credit (the admission function, unchanged apart from that) ──

create or replace function claude.start_job_admit(p_token text, p_user_id uuid, p_kind text, p_job_type text, p_parent_job_id uuid,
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
    v_charge := case when v_n < 2 then 0 else 5 end; -- 0.5 a change after the first two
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

-- ── 3. Preview stills ───────────────────────────────────────────────────────
-- (Rendering itself is done by 20261022120000_claude_renders.sql: the customer starts a render from the
-- chat, which is their approval of the plan; no second render queue lives on claude_jobs.)

create or replace function claude.job_json(j public.claude_jobs) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', j.id, 'user_id', j.user_id, 'kind', j.kind, 'job_type', j.job_type, 'parent_job_id', j.parent_job_id,
    'routed_model', j.routed_model, 'model', j.model, 'status', j.status, 'low_balance', j.low_balance, 'queued_reason', j.queued_reason,
    'credits_tenths', j.credits_tenths, 'refunded', j.refunded, 'est_cost_usd', j.est_cost_usd, 'cost_usd', j.cost_usd,
    'input', j.input, 'output', j.output, 'error', j.error, 'created_at', j.created_at, 'started_at', j.started_at, 'finished_at', j.finished_at,
    'byok', j.byok, 'transcript_status', j.transcript_status,
    'transcript_language', j.transcript->>'language', 'transcript_model', j.transcript->>'model',
    'preview_times', (select jsonb_agg(p->'t') from jsonb_array_elements(case when jsonb_typeof(j.transcript->'previews') = 'array' then j.transcript->'previews' else '[]'::jsonb end) p))
$$;

-- Preview stills saved by the app after the sandbox reported them (keys in Era's storage).
create function public.server_claude_set_previews(p_token text, p_job_id uuid, p_previews jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  if jsonb_typeof(p_previews) <> 'array' or jsonb_array_length(p_previews) > 24 then raise exception 'invalid previews' using errcode = '22023'; end if;
  update public.claude_jobs set transcript = coalesce(transcript, '{}'::jsonb) || jsonb_build_object('previews', p_previews) where id = p_job_id;
end $$;

-- ── 4. Cost per export (this month, Era's key only) ─────────────────────────

-- Each export's cost includes its revisions; jobs on the customer's own key are left out.
create function public.server_claude_cost_per_export(p_token text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_month date := date_trunc('month', claude.today())::date;
begin
  perform claude.assert_token(p_token);
  return (with e as (
      select x.id, x.model, x.kind,
             coalesce(x.cost_usd, 0) + coalesce((select sum(coalesce(r.cost_usd, 0)) from public.claude_jobs r where r.parent_job_id = x.id and not r.byok), 0) as cost,
             (select count(*) from public.claude_jobs r where r.parent_job_id = x.id and r.status = 'succeeded') as revisions
        from public.claude_jobs x
       where x.job_type = 'export' and x.status = 'succeeded' and not x.byok and x.created_at >= v_month)
    select jsonb_build_object(
      'exports', (select count(*) from e),
      'avg_cost_usd', (select round(avg(cost)::numeric, 6) from e),
      'total_cost_usd', (select round(coalesce(sum(cost), 0)::numeric, 6) from e),
      'avg_revisions', (select round(avg(revisions)::numeric, 2) from e),
      'by_model', coalesce((select jsonb_agg(m order by m->>'model') from (
          select jsonb_build_object('model', model, 'exports', count(*), 'avg_cost_usd', round(avg(cost)::numeric, 6)) m from e group by model) t), '[]'::jsonb),
      'by_kind', coalesce((select jsonb_agg(k order by k->>'kind') from (
          select jsonb_build_object('kind', kind, 'exports', count(*), 'avg_cost_usd', round(avg(cost)::numeric, 6)) k from e group by kind) t), '[]'::jsonb)));
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'claude' loop
    execute format('revoke all on function %s from public', f.sig);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on function %s from anon, authenticated', f.sig); end if;
  end loop;
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('server_claude_set_previews', 'server_claude_cost_per_export') loop
    execute format('revoke all on function %s from public', f.sig);
    execute format('grant execute on function %s to anon, authenticated', f.sig);
  end loop;
end $$;
