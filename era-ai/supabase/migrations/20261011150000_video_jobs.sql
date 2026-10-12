-- Era AI · video jobs (provider-backed generation, versions, webhooks)
--
-- NOT APPLIED. Review, then apply in Supabase (SQL editor, or ask Claude to
-- apply it once you approve). Until it is applied, keep VIDEO_PROVIDER=off.
--
-- Follows the existing pattern: customers can only READ their own rows through
-- RLS; every write goes through security-definer `server_*` functions that
-- require ERA_SERVER_TOKEN. Provider job ids live in the private schema and
-- are never readable by customers.

-- ── Tables ──────────────────────────────────────────────────────────────────
create table public.video_jobs (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles(id) on delete cascade,
  project_ref       text not null references public.projects(ref) on delete cascade,
  parent_job_id     uuid references public.video_jobs(id) on delete set null,
  version           integer not null check (version >= 1),
  kind              text not null check (kind in ('generate', 'revise')),
  client_request_id text not null check (char_length(client_request_id) between 8 and 80),
  prompt            text not null check (char_length(prompt) between 1 and 4000),
  options           jsonb not null,
  reference_files   jsonb not null default '[]'::jsonb,
  credits           integer not null default 0 check (credits >= 0),
  refunded          boolean not null default false,
  status            text not null default 'waiting' check (status in
                      ('waiting', 'submitting', 'queued', 'in_progress', 'delivering', 'completed', 'failed', 'canceled', 'needs_attention')),
  stage             text check (stage in ('planning', 'generating', 'finishing', 'rendering')),
  progress_done     integer check (progress_done >= 0),
  progress_total    integer check (progress_total >= 0),
  failure           text check (char_length(failure) <= 40),
  attempts          integer not null default 0,
  next_check_at     timestamptz,
  submitted_at      timestamptz,
  completed_at      timestamptz,
  result_key        text check (result_key ~ '^results/[0-9a-f-]{36}/[0-9a-f-]{36}\.mp4$'),
  result_size       bigint check (result_size > 0),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (user_id, client_request_id),
  unique (project_ref, version)
);
create index video_jobs_due_idx on public.video_jobs (status, next_check_at);
create index video_jobs_project_idx on public.video_jobs (project_ref, version);
create index video_jobs_user_active_idx on public.video_jobs (user_id, status);

alter table public.video_jobs enable row level security;
create policy "video_jobs: owner or admin can read" on public.video_jobs
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin)
  );
revoke all on public.video_jobs from anon, authenticated;
grant select on public.video_jobs to authenticated;

-- Provider job ids: server-only.
create table private.video_job_links (
  job_id          uuid primary key references public.video_jobs(id) on delete cascade,
  provider        text not null check (char_length(provider) <= 40),
  provider_job_id text not null check (char_length(provider_job_id) <= 200),
  unique (provider, provider_job_id)
);
alter table private.video_job_links enable row level security;

-- Webhook delivery ids already processed (replay / retry dedupe).
create table private.video_webhook_events (
  event_id    text primary key check (char_length(event_id) <= 200),
  received_at timestamptz not null default now()
);
alter table private.video_webhook_events enable row level security;

-- ── Helpers ─────────────────────────────────────────────────────────────────
create or replace function private.video_assert_token(p_token text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_token is null or not exists (select 1 from private.server_secret s where s.id = 1 and s.token = p_token) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end $$;

create or replace function private.video_job_json(j public.video_jobs)
returns jsonb language sql stable security definer set search_path = '' as $$
  select to_jsonb(j) || jsonb_build_object(
    'provider', l.provider,
    'provider_job_id', l.provider_job_id
  )
  from (select 1) one
  left join private.video_job_links l on l.job_id = j.id
$$;

-- ── Create (dedupe, active limit, atomic charge, versioning) ────────────────
create or replace function public.server_video_job_create(
  p_token text,
  p_user_id uuid,
  p_project_ref text,
  p_parent_job_id uuid,
  p_kind text,
  p_client_request_id text,
  p_title text,
  p_prompt text,
  p_options jsonb,
  p_references jsonb,
  p_credits integer,
  p_active_limit integer,
  p_aspect text,
  p_duration integer
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_profile  public.profiles;
  v_existing public.video_jobs;
  v_job      public.video_jobs;
  v_balance  integer;
  v_charge   integer;
  v_version  integer;
begin
  perform private.video_assert_token(p_token);
  if p_credits < 0 then raise exception 'invalid credits'; end if;

  -- Lock the customer's profile: serialises their requests so dedupe, the
  -- active-job limit and the balance check can't race.
  select * into v_profile from public.profiles where id = p_user_id for update;
  if not found then raise exception 'unknown user'; end if;

  select * into v_existing from public.video_jobs where user_id = p_user_id and client_request_id = p_client_request_id;
  if found then
    return jsonb_build_object('ok', true, 'duplicate', true, 'job', private.video_job_json(v_existing));
  end if;

  if p_parent_job_id is not null and not exists (
    select 1 from public.video_jobs where id = p_parent_job_id and user_id = p_user_id and project_ref = p_project_ref
  ) then
    return jsonb_build_object('ok', false, 'code', 'parent_not_found');
  end if;

  if (select count(*) from public.video_jobs
      where user_id = p_user_id and status in ('waiting', 'submitting', 'queued', 'in_progress', 'delivering')) >= p_active_limit then
    return jsonb_build_object('ok', false, 'code', 'too_many_active', 'limit', p_active_limit);
  end if;

  v_charge := case when v_profile.unlimited then 0 else p_credits end;
  select coalesce(sum(delta), 0) into v_balance from public.credit_ledger where user_id = p_user_id;
  if v_balance < v_charge then
    return jsonb_build_object('ok', false, 'code', 'insufficient_credits', 'balance', v_balance, 'required', v_charge);
  end if;

  if p_parent_job_id is null then
    insert into public.projects (ref, user_id, mode, title, prompt, aspect, duration_seconds, credits, priority, status)
    values (p_project_ref, p_user_id, 'generate', p_title, p_prompt, p_aspect, greatest(1, p_duration), v_charge, v_profile.priority, 'in_production');
  else
    update public.projects
       set status = 'in_production', credits = credits + v_charge, updated_at = now()
     where ref = p_project_ref and user_id = p_user_id;
  end if;

  select coalesce(max(version), 0) + 1 into v_version from public.video_jobs where project_ref = p_project_ref;

  insert into public.video_jobs (user_id, project_ref, parent_job_id, version, kind, client_request_id, prompt, options, reference_files, credits, next_check_at)
  values (p_user_id, p_project_ref, p_parent_job_id, v_version, p_kind, p_client_request_id, p_prompt, p_options, coalesce(p_references, '[]'::jsonb), v_charge, now())
  returning * into v_job;

  if v_charge > 0 then
    insert into public.credit_ledger (user_id, delta, reason, ref, note)
    values (p_user_id, -v_charge, 'project', p_project_ref, 'Video v' || v_version);
  end if;

  return jsonb_build_object('ok', true, 'duplicate', false, 'job', private.video_job_json(v_job));
end $$;

-- ── Compare-and-set update ──────────────────────────────────────────────────
-- Applies p_patch (camelCase keys, see src/lib/video/supabase-store.ts) only
-- if the job is still in one of p_from. Returns the job, or null.
create or replace function public.server_video_job_transition(p_token text, p_id uuid, p_from text[], p_patch jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_job public.video_jobs;
begin
  perform private.video_assert_token(p_token);
  update public.video_jobs set
    status        = coalesce(p_patch->>'status', status),
    stage         = case when p_patch ? 'stage' then p_patch->>'stage' else stage end,
    progress_done = case when p_patch ? 'progressDone' then (p_patch->>'progressDone')::integer else progress_done end,
    progress_total= case when p_patch ? 'progressTotal' then (p_patch->>'progressTotal')::integer else progress_total end,
    failure       = case when p_patch ? 'failure' then p_patch->>'failure' else failure end,
    attempts      = coalesce((p_patch->>'attempts')::integer, attempts),
    next_check_at = case when p_patch ? 'nextCheckAt' then (p_patch->>'nextCheckAt')::timestamptz else next_check_at end,
    submitted_at  = case when p_patch ? 'submittedAt' then (p_patch->>'submittedAt')::timestamptz else submitted_at end,
    completed_at  = case when p_patch ? 'completedAt' then (p_patch->>'completedAt')::timestamptz else completed_at end,
    result_key    = case when p_patch ? 'resultKey' then p_patch->>'resultKey' else result_key end,
    result_size   = case when p_patch ? 'resultSize' then (p_patch->>'resultSize')::bigint else result_size end,
    updated_at    = now()
  where id = p_id and status = any (p_from)
  returning * into v_job;
  if not found then return null; end if;

  if p_patch ? 'providerJobId' and p_patch->>'providerJobId' is not null then
    insert into private.video_job_links (job_id, provider, provider_job_id)
    values (v_job.id, coalesce(p_patch->>'provider', 'unknown'), p_patch->>'providerJobId')
    on conflict (job_id) do update set provider = excluded.provider, provider_job_id = excluded.provider_job_id;
  end if;

  -- Keep the project's status (shown in My projects and /admin) in step.
  if v_job.status = 'completed' then
    update public.projects set status = 'delivered', updated_at = now() where ref = v_job.project_ref;
  elsif v_job.status in ('failed', 'canceled') and not exists (
    select 1 from public.video_jobs where project_ref = v_job.project_ref and status = 'completed'
  ) and not exists (
    select 1 from public.video_jobs where project_ref = v_job.project_ref
      and status in ('waiting', 'submitting', 'queued', 'in_progress', 'delivering', 'needs_attention')
  ) then
    update public.projects set status = 'cancelled', updated_at = now() where ref = v_job.project_ref;
  elsif v_job.status in ('failed', 'canceled') then
    update public.projects set status = 'delivered', updated_at = now()
     where ref = v_job.project_ref
       and exists (select 1 from public.video_jobs where project_ref = v_job.project_ref and status = 'completed');
  end if;

  return private.video_job_json(v_job);
end $$;

-- ── Reads ───────────────────────────────────────────────────────────────────
create or replace function public.server_video_job_get(p_token text, p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_job public.video_jobs;
begin
  perform private.video_assert_token(p_token);
  select * into v_job from public.video_jobs where id = p_id;
  if not found then return null; end if;
  return private.video_job_json(v_job);
end $$;

create or replace function public.server_video_job_by_provider(p_token text, p_provider text, p_provider_job_id text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_job public.video_jobs;
begin
  perform private.video_assert_token(p_token);
  select j.* into v_job from public.video_jobs j
    join private.video_job_links l on l.job_id = j.id
   where l.provider = p_provider and l.provider_job_id = p_provider_job_id;
  if not found then return null; end if;
  return private.video_job_json(v_job);
end $$;

create or replace function public.server_video_jobs_for_project(p_token text, p_project_ref text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform private.video_assert_token(p_token);
  return coalesce((select jsonb_agg(private.video_job_json(j) order by j.version)
                     from public.video_jobs j where j.project_ref = p_project_ref), '[]'::jsonb);
end $$;

create or replace function public.server_video_jobs_due(p_token text, p_statuses text[], p_now timestamptz, p_limit integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform private.video_assert_token(p_token);
  return coalesce((select jsonb_agg(private.video_job_json(j)) from (
    select * from public.video_jobs
     where status = any (p_statuses) and next_check_at is not null and next_check_at <= p_now
     order by next_check_at limit least(p_limit, 100)
  ) j), '[]'::jsonb);
end $$;

create or replace function public.server_video_jobs_stale(p_token text, p_status text, p_before timestamptz, p_limit integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform private.video_assert_token(p_token);
  return coalesce((select jsonb_agg(private.video_job_json(j)) from (
    select * from public.video_jobs where status = p_status and updated_at < p_before
     order by updated_at limit least(p_limit, 100)
  ) j), '[]'::jsonb);
end $$;

-- Jobs a person should look at (admin page).
create or replace function public.server_video_jobs_attention(p_token text, p_limit integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform private.video_assert_token(p_token);
  return coalesce((select jsonb_agg(private.video_job_json(j)) from (
    select * from public.video_jobs where status in ('needs_attention', 'submitting', 'delivering')
     order by updated_at limit least(p_limit, 100)
  ) j), '[]'::jsonb);
end $$;

-- ── Refund (once) ───────────────────────────────────────────────────────────
create or replace function public.server_video_job_refund(p_token text, p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_job public.video_jobs;
begin
  perform private.video_assert_token(p_token);
  update public.video_jobs set refunded = true, updated_at = now()
   where id = p_id and refunded = false
  returning * into v_job;
  if found and v_job.credits > 0 then
    insert into public.credit_ledger (user_id, delta, reason, ref, note)
    values (v_job.user_id, v_job.credits, 'refund', v_job.project_ref, 'Video v' || v_job.version || ' did not finish');
  end if;
end $$;

-- ── Webhook dedupe ──────────────────────────────────────────────────────────
create or replace function public.server_video_webhook_seen(p_token text, p_event_id text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform private.video_assert_token(p_token);
  insert into private.video_webhook_events (event_id) values (p_event_id) on conflict do nothing;
  if not found then return false; end if;
  delete from private.video_webhook_events where received_at < now() - interval '30 days';
  return true;
end $$;

-- ── Permissions ─────────────────────────────────────────────────────────────
revoke all on function private.video_assert_token(text) from public, anon, authenticated;
revoke all on function private.video_job_json(public.video_jobs) from public, anon, authenticated;
do $$
declare f text;
begin
  foreach f in array array[
    'public.server_video_job_create(text, uuid, text, uuid, text, text, text, text, jsonb, jsonb, integer, integer, text, integer)',
    'public.server_video_job_transition(text, uuid, text[], jsonb)',
    'public.server_video_job_get(text, uuid)',
    'public.server_video_job_by_provider(text, text, text)',
    'public.server_video_jobs_for_project(text, text)',
    'public.server_video_jobs_due(text, text[], timestamptz, integer)',
    'public.server_video_jobs_stale(text, text, timestamptz, integer)',
    'public.server_video_jobs_attention(text, integer)',
    'public.server_video_job_refund(text, uuid)',
    'public.server_video_webhook_seen(text, text)'
  ] loop
    execute format('revoke all on function %s from public', f);
    -- Callable with the publishable key, but useless without ERA_SERVER_TOKEN.
    execute format('grant execute on function %s to anon, authenticated', f);
  end loop;
end $$;
