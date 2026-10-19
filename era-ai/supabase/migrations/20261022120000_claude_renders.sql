-- Rendering: a VIVI plan becomes a video in its own Vercel Sandbox (ffmpeg cuts, Remotion draws).
--
-- NOT APPLIED YET. Apply it to production (project hwodwdsotsjhkgrwyjno) before the Render button is used;
-- until then the render routes answer "Rendering isn't set up yet".
--
-- One render per plan (an export or one of its revisions): claude_renders.plan_job_id is unique.
-- Starting again while it is queued, rendering or done returns the same row (idempotent clicks).
-- A failed or expired render starts again on the same row (attempt + 1), up to 5 attempts.
-- Rendering costs no credits: it is part of the export credit already charged.
--
-- The sandbox authenticates with a one-time token made for the attempt; only its SHA-256 is stored.
-- It downloads the footage through Era, uploads the MP4 to Era's private Blob store
-- (results/<user>/renders/<render>-<attempt>.mp4) and reports back. A finished video is kept 24 hours
-- (expires_at); after that the app stops serving it and the daily sweep deletes the file.
--
-- Limits (checked under a lock on the plan's job row, then counted):
--   2 renders in progress per customer · RENDER_MAX_ACTIVE (claude_settings, default 8) in progress
--   across Era · 20 render starts per customer per UTC day.

create table public.claude_renders (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  plan_job_id   uuid not null unique references public.claude_jobs(id) on delete cascade,
  export_id     uuid not null references public.claude_jobs(id) on delete cascade,
  status        text not null check (status in ('queued', 'rendering', 'done', 'failed', 'expired')),
  attempt       integer not null default 1 check (attempt between 1 and 5),
  progress      real check (progress between 0 and 1),
  mock          boolean not null default false,
  media_key     text check (char_length(media_key) <= 300),
  aspect        text check (aspect in ('9:16', '16:9', '1:1', '4:5')),
  spec          jsonb not null check (jsonb_typeof(spec) = 'object'),
  token_hash    text check (token_hash ~ '^[0-9a-f]{64}$'),
  sandbox       text check (char_length(sandbox) <= 120),
  output_key    text check (char_length(output_key) <= 300),
  output_bytes  bigint check (output_bytes >= 0),
  duration_s    numeric(10, 3) check (duration_s >= 0),
  error         text,
  created_at    timestamptz not null default now(),
  started_at    timestamptz not null default now(),
  finished_at   timestamptz,
  expires_at    timestamptz,
  check (status not in ('queued', 'rendering') or token_hash is not null),
  check (status <> 'done' or expires_at is not null),
  check (output_key is null or output_key like ('results/' || user_id::text || '/renders/%'))
);
create index claude_renders_user on public.claude_renders (user_id, started_at desc);
create index claude_renders_open on public.claude_renders (status, started_at) where status in ('queued', 'rendering');
create index claude_renders_expiring on public.claude_renders (expires_at) where status = 'done';
create index claude_renders_export on public.claude_renders (export_id);

alter table public.claude_renders enable row level security;
revoke all on public.claude_renders from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on public.claude_renders from anon; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then revoke all on public.claude_renders from authenticated; end if;
end $$;

-- What the app reads of a render (never the token hash or the spec).
create function claude.render_json(r public.claude_renders) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', r.id, 'user_id', r.user_id, 'plan_job_id', r.plan_job_id, 'export_id', r.export_id, 'status', r.status,
    'attempt', r.attempt, 'progress', r.progress, 'mock', r.mock, 'output_key', r.output_key, 'output_bytes', r.output_bytes,
    'duration_s', r.duration_s, 'aspect', r.aspect, 'error', r.error, 'created_at', r.created_at, 'started_at', r.started_at,
    'finished_at', r.finished_at, 'expires_at', r.expires_at)
$$;

-- Starts (or returns) the render of a plan. Locks the plan's job row, so two clicks can't both start one.
create function public.server_claude_render_begin(p_token text, p_user_id uuid, p_plan_job_id uuid, p_export_id uuid, p_media_key text,
                                                  p_aspect text, p_spec jsonb, p_token_hash text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_job public.claude_jobs;
  v_r public.claude_renders;
  v_max integer;
  v_exists boolean;
begin
  perform claude.assert_token(p_token);
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then raise exception 'a token hash is required' using errcode = '22023'; end if;
  if p_media_key is not null and p_media_key not like ('uploads/' || p_user_id::text || '/%') then raise exception 'invalid media key' using errcode = '22023'; end if;

  select * into v_job from public.claude_jobs where id = p_plan_job_id and user_id = p_user_id for update;
  if not found or v_job.job_type not in ('export', 'revision') or coalesce(v_job.parent_job_id, v_job.id) <> p_export_id then
    return jsonb_build_object('ok', false, 'code', 'not_found', 'reason', 'That plan was not found.');
  end if;
  if v_job.status <> 'succeeded' or v_job.output is null then
    return jsonb_build_object('ok', false, 'code', 'not_ready', 'reason', 'This plan isn''t finished yet.');
  end if;

  select * into v_r from public.claude_renders where plan_job_id = p_plan_job_id for update;
  v_exists := found;
  if v_exists and (v_r.status in ('queued', 'rendering') or (v_r.status = 'done' and v_r.expires_at > now())) then
    return jsonb_build_object('ok', true, 'started', false, 'render', claude.render_json(v_r));
  end if;
  if v_exists and v_r.attempt >= 5 then
    return jsonb_build_object('ok', false, 'code', 'attempts', 'reason', 'This plan has been rendered 5 times. Ask for a change to render a new version.');
  end if;

  if (select count(*) from public.claude_renders where user_id = p_user_id and status in ('queued', 'rendering')) >= 2 then
    return jsonb_build_object('ok', false, 'code', 'busy', 'reason', 'You already have 2 videos rendering. Try again when one is done.');
  end if;
  v_max := coalesce((select s.value::integer from public.claude_settings s where s.key = 'RENDER_MAX_ACTIVE' and s.value ~ '^\d{1,4}$'), 8);
  if (select count(*) from public.claude_renders where status in ('queued', 'rendering')) >= v_max then
    return jsonb_build_object('ok', false, 'code', 'high_demand', 'reason', 'Era is rendering a lot of videos right now. Please try again in a few minutes.');
  end if;
  if (select count(*) from public.claude_renders where user_id = p_user_id and (started_at at time zone 'utc')::date = claude.today()) >= 20 then
    return jsonb_build_object('ok', false, 'code', 'daily_limit', 'reason', 'You''ve started 20 renders today. The limit resets at midnight UTC.');
  end if;

  if v_exists then
    -- A free retry (after a failure) or a re-render (after the file expired), on the same row.
    update public.claude_renders set status = 'queued', attempt = v_r.attempt + 1, progress = 0, mock = false, media_key = p_media_key,
           aspect = p_aspect, spec = p_spec, token_hash = p_token_hash, sandbox = null, output_key = null, output_bytes = null,
           duration_s = null, error = null, started_at = now(), finished_at = null, expires_at = null
     where id = v_r.id returning * into v_r;
  else
    insert into public.claude_renders (user_id, plan_job_id, export_id, status, progress, media_key, aspect, spec, token_hash)
    values (p_user_id, p_plan_job_id, p_export_id, 'queued', 0, p_media_key, p_aspect, p_spec, p_token_hash)
    returning * into v_r;
  end if;
  return jsonb_build_object('ok', true, 'started', true, 'render', claude.render_json(v_r));
end $$;

-- The sandbox is up: the render is now rendering.
create function public.server_claude_render_sandbox(p_token text, p_render_id uuid, p_sandbox text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  update public.claude_renders set sandbox = left(p_sandbox, 120), status = 'rendering'
   where id = p_render_id and status in ('queued', 'rendering');
end $$;

-- What the sandbox may download: the footage, only while its render runs and with its token.
create function public.server_claude_render_media(p_token text, p_render_id uuid, p_token_hash text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_r public.claude_renders;
begin
  perform claude.assert_token(p_token);
  select * into v_r from public.claude_renders where id = p_render_id;
  if not found or v_r.status not in ('queued', 'rendering') or v_r.token_hash is distinct from p_token_hash or v_r.media_key is null then return null; end if;
  return jsonb_build_object('user_id', v_r.user_id, 'key', v_r.media_key);
end $$;

-- Progress from the sandbox (0–1, never backwards).
create function public.server_claude_render_progress(p_token text, p_render_id uuid, p_token_hash text, p_progress real)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  update public.claude_renders set progress = greatest(coalesce(progress, 0), least(1, greatest(0, coalesce(p_progress, 0)))), status = 'rendering'
   where id = p_render_id and status in ('queued', 'rendering') and token_hash = p_token_hash;
  return found;
end $$;

-- The sandbox's result (or a start failure). The token works once.
create function public.server_claude_render_finish(p_token text, p_render_id uuid, p_token_hash text, p_ok boolean, p_mock boolean,
                                                   p_output_key text, p_output_bytes bigint, p_duration numeric, p_error text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_r public.claude_renders;
begin
  perform claude.assert_token(p_token);
  select * into v_r from public.claude_renders where id = p_render_id for update;
  if not found or v_r.token_hash is distinct from p_token_hash then return jsonb_build_object('ok', false, 'code', 'not_found'); end if;
  if v_r.status not in ('queued', 'rendering') then return jsonb_build_object('ok', false, 'code', 'already_finished'); end if;
  if p_ok then
    if not coalesce(p_mock, false) and (p_output_key is null or p_output_key not like ('results/' || v_r.user_id::text || '/renders/' || v_r.id::text || '-%')) then
      raise exception 'invalid output key' using errcode = '22023';
    end if;
    update public.claude_renders set status = 'done', progress = 1, mock = coalesce(p_mock, false), output_key = case when p_mock then null else p_output_key end,
           output_bytes = p_output_bytes, duration_s = p_duration, token_hash = null, error = null, finished_at = now(),
           expires_at = now() + interval '24 hours'
     where id = p_render_id returning * into v_r;
  else
    update public.claude_renders set status = 'failed', token_hash = null, error = left(coalesce(p_error, 'The render failed.'), 2000), finished_at = now()
     where id = p_render_id returning * into v_r;
  end if;
  return jsonb_build_object('ok', true, 'render', claude.render_json(v_r), 'sandbox', v_r.sandbox);
end $$;

-- One render, for its owner (or any, with p_user_id null, for the sweep and admin).
create function public.server_claude_render_get(p_token text, p_render_id uuid, p_user_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  return (select claude.render_json(r) from public.claude_renders r where r.id = p_render_id and (p_user_id is null or r.user_id = p_user_id));
end $$;

-- The render of one plan job, for its owner.
create function public.server_claude_render_for_job(p_token text, p_plan_job_id uuid, p_user_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  return (select claude.render_json(r) from public.claude_renders r where r.plan_job_id = p_plan_job_id and r.user_id = p_user_id);
end $$;

-- Daily sweep: done renders past their 24 hours become expired (their files are returned for deletion);
-- renders that never reported back are failed (their sandboxes are returned to be stopped).
create function public.server_claude_render_sweep(p_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_expired jsonb; v_stuck jsonb;
begin
  perform claude.assert_token(p_token);
  with x as (
    update public.claude_renders r set status = 'expired', output_key = null
      from (select id, output_key from public.claude_renders where status = 'done' and expires_at <= now() for update) old
     where r.id = old.id
    returning r.id, old.output_key
  ) select coalesce(jsonb_agg(jsonb_build_object('id', id, 'key', output_key)), '[]'::jsonb) into v_expired from x;
  with s as (
    update public.claude_renders set status = 'failed', token_hash = null, finished_at = now(),
           error = 'The render stopped without finishing. You can try again for free.'
     where (status = 'rendering' and started_at < now() - interval '50 minutes')
        or (status = 'queued' and started_at < now() - interval '10 minutes')
    returning id, sandbox
  ) select coalesce(jsonb_agg(jsonb_build_object('id', id, 'sandbox', sandbox)), '[]'::jsonb) into v_stuck from s;
  return jsonb_build_object('expired', v_expired, 'stuck', v_stuck);
end $$;

-- The prepared renderer snapshot (Chrome, Remotion, ffmpeg, the bundle), made from /admin/claude.
create function public.server_claude_renderer_snapshot(p_token text)
returns text language plpgsql stable security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  return (select s.value from public.claude_settings s where s.key = 'RENDER_SNAPSHOT_ID');
end $$;

create function public.server_claude_admin_set_renderer_snapshot(p_token text, p_snapshot text, p_actor text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  perform claude.assert_actor(p_actor, 'prepare the renderer');
  if p_snapshot is null or p_snapshot !~ '^snap_[A-Za-z0-9]{8,64}$' then raise exception 'invalid snapshot id' using errcode = '22023'; end if;
  insert into public.claude_settings (key, value, updated_at, updated_by) values ('RENDER_SNAPSHOT_ID', p_snapshot, now(), p_actor)
  on conflict (key) do update set value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by;
  return jsonb_build_object('ok', true, 'snapshot', p_snapshot);
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'claude' and p.proname = 'render_json' loop
    execute format('revoke all on function %s from public', f.sig);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on function %s from anon, authenticated', f.sig); end if;
  end loop;
  -- Token-gated entry points: callable with the publishable key, useless without ERA_SERVER_TOKEN.
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('server_claude_render_begin', 'server_claude_render_sandbox', 'server_claude_render_media',
              'server_claude_render_progress', 'server_claude_render_finish', 'server_claude_render_get', 'server_claude_render_for_job',
              'server_claude_render_sweep', 'server_claude_renderer_snapshot', 'server_claude_admin_set_renderer_snapshot') loop
    execute format('revoke all on function %s from public', f.sig);
    execute format('grant execute on function %s to anon, authenticated', f.sig);
  end loop;
end $$;
