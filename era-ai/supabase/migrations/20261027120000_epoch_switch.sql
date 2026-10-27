-- The Era ↔ Epoch switch (docs/claude/README.md, "Epoch").
--
--   * profiles.epoch_mode: per-user override of EPOCH_MODE (null = follow it). 'shadow' plans with Claude and also
--     asks Epoch in the background; 'on' plans with Epoch and falls back to Claude when Epoch can't.
--   * public.epoch_runs: one row per job Epoch planned (shadow or on): the Epoch timeline, its critique score, how
--     long it took, and the blind-review pair it became. Server functions only; nothing is readable by clients.

alter table public.profiles add column if not exists epoch_mode text check (epoch_mode in ('off', 'shadow', 'on'));

create table if not exists public.epoch_runs (
  job_id             uuid primary key references public.claude_jobs (id) on delete cascade,
  user_id            uuid not null references public.profiles (id) on delete cascade,
  mode               text not null check (mode in ('shadow', 'on')),
  status             text not null check (status in ('ok', 'failed')),
  used               boolean not null default false,  -- the customer got Epoch's plan
  epoch_asset_id     text check (char_length(epoch_asset_id) <= 80),
  epoch_timeline_id  text check (char_length(epoch_timeline_id) <= 80),
  created_by         text check (created_by in ('heuristic', 'brain')),
  critique_score     numeric,
  latency_ms         integer check (latency_ms >= 0),
  review_pair_id     text check (char_length(review_pair_id) <= 80),
  final_sent         boolean not null default false,
  error              text check (char_length(error) <= 500),
  created_at         timestamptz not null default now(),
  check ((status = 'ok') = (epoch_timeline_id is not null))
);
create index if not exists epoch_runs_created on public.epoch_runs (created_at desc);
alter table public.epoch_runs enable row level security;

create or replace function public.server_epoch_mode(p_token text, p_user_id uuid)
returns text language plpgsql stable security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  return (select epoch_mode from public.profiles where id = p_user_id);
end $$;

create or replace function public.server_epoch_set_mode(p_token text, p_user_id uuid, p_mode text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  if p_mode is not null and p_mode not in ('off', 'shadow', 'on') then raise exception 'invalid mode' using errcode = '22023'; end if;
  update public.profiles set epoch_mode = p_mode where id = p_user_id;
  if not found then raise exception 'user not found' using errcode = 'P0002'; end if;
end $$;

create or replace function public.server_epoch_record_run(p_token text, p_run jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  insert into public.epoch_runs (job_id, user_id, mode, status, used, epoch_asset_id, epoch_timeline_id, created_by,
                                 critique_score, latency_ms, review_pair_id, error)
  values ((p_run->>'job_id')::uuid, (p_run->>'user_id')::uuid, p_run->>'mode', p_run->>'status',
          coalesce((p_run->>'used')::boolean, false), p_run->>'epoch_asset_id', p_run->>'epoch_timeline_id',
          p_run->>'created_by', (p_run->>'critique_score')::numeric, (p_run->>'latency_ms')::integer,
          p_run->>'review_pair_id', left(p_run->>'error', 500))
  on conflict (job_id) do update set status = excluded.status, used = excluded.used,
    epoch_timeline_id = excluded.epoch_timeline_id, created_by = excluded.created_by,
    critique_score = excluded.critique_score, latency_ms = excluded.latency_ms,
    review_pair_id = coalesce(excluded.review_pair_id, public.epoch_runs.review_pair_id), error = excluded.error;
end $$;

-- The Epoch run behind an export (for its revisions and the final-edit signal).
create or replace function public.server_epoch_run(p_token text, p_job_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  return (select to_jsonb(r) from public.epoch_runs r where r.job_id = p_job_id);
end $$;

create or replace function public.server_epoch_mark_final(p_token text, p_job_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  update public.epoch_runs set final_sent = true where job_id = p_job_id and status = 'ok' and used and not final_sent;
  return found;
end $$;

-- Admin scoreboard: the last 30 days of Epoch runs.
create or replace function public.server_epoch_summary(p_token text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  return (select jsonb_build_object(
      'runs', count(*),
      'ok', count(*) filter (where status = 'ok'),
      'used', count(*) filter (where used),
      'shadow', count(*) filter (where mode = 'shadow'),
      'review_pairs', count(review_pair_id),
      'mean_score', round(avg(critique_score), 1),
      'p50_latency_ms', percentile_disc(0.5) within group (order by latency_ms),
      'users_on', (select count(*) from public.profiles where epoch_mode = 'on'),
      'users_shadow', (select count(*) from public.profiles where epoch_mode = 'shadow'),
      'recent_errors', coalesce((select jsonb_agg(e.error) from (select error from public.epoch_runs
                                  where error is not null order by created_at desc limit 5) e), '[]'::jsonb))
    from public.epoch_runs where created_at > now() - interval '30 days');
end $$;

do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname like 'server\_epoch\_%' loop
    execute format('revoke all on function %s from public', f.sig);
    execute format('grant execute on function %s to anon, authenticated', f.sig);
  end loop;
end $$;
