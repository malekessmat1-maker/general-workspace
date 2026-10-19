-- Transcripts made inside the job's sandbox (faster-whisper), stored on the job.
--
-- Applied to production 2026-10-19 with the owner's approval.
--
-- An export can name an uploaded video (input.media.key). Before Claude is called, Era starts a
-- Vercel Sandbox that downloads the footage from Era, extracts the audio with ffmpeg and runs
-- faster-whisper (small with language detection; medium when the language is Arabic). The sandbox
-- authenticates with a one-time token made for this job; only its SHA-256 is stored here. The
-- result comes back to Era, is stored in claude_jobs.transcript (the full JSON with word timings),
-- and its text form is added to the job's input so the edit prompt (and every revision) uses it.
-- The job keeps its admission (credits charged, worst-case cost reserved) while it transcribes.

alter table public.claude_jobs add column transcript jsonb check (transcript is null or jsonb_typeof(transcript) = 'object');
alter table public.claude_jobs add column transcript_status text check (transcript_status in ('pending', 'done', 'failed'));
alter table public.claude_jobs add column transcript_token_hash text check (transcript_token_hash ~ '^[0-9a-f]{64}$');
alter table public.claude_jobs add column transcript_sandbox text check (char_length(transcript_sandbox) <= 120);
alter table public.claude_jobs add column transcript_started_at timestamptz;
alter table public.claude_jobs add constraint claude_jobs_transcript_pending_token
  check (transcript_status is distinct from 'pending' or transcript_token_hash is not null);

create or replace function claude.job_json(j public.claude_jobs) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', j.id, 'user_id', j.user_id, 'kind', j.kind, 'job_type', j.job_type, 'parent_job_id', j.parent_job_id,
    'routed_model', j.routed_model, 'model', j.model, 'status', j.status, 'low_balance', j.low_balance, 'queued_reason', j.queued_reason,
    'credits_tenths', j.credits_tenths, 'refunded', j.refunded, 'est_cost_usd', j.est_cost_usd, 'cost_usd', j.cost_usd,
    'input', j.input, 'output', j.output, 'error', j.error, 'created_at', j.created_at, 'started_at', j.started_at, 'finished_at', j.finished_at,
    'byok', j.byok, 'transcript_status', j.transcript_status,
    'transcript_language', j.transcript->>'language', 'transcript_model', j.transcript->>'model')
$$;

-- Marks a running export as waiting for its transcript, with the hash of the sandbox's one-time token.
create function public.server_claude_transcript_begin(p_token text, p_job_id uuid, p_token_hash text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_job public.claude_jobs;
begin
  perform claude.assert_token(p_token);
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then raise exception 'a token hash is required' using errcode = '22023'; end if;
  select * into v_job from public.claude_jobs where id = p_job_id for update;
  if not found then raise exception 'job not found' using errcode = 'P0002'; end if;
  if v_job.status <> 'running' or v_job.job_type <> 'export' or coalesce(jsonb_typeof(v_job.input->'media'), '') <> 'object' then
    raise exception 'only a running export with footage is transcribed' using errcode = '22023';
  end if;
  if v_job.transcript_status is not null then return jsonb_build_object('ok', false, 'code', 'already_started'); end if;
  update public.claude_jobs set transcript_status = 'pending', transcript_token_hash = p_token_hash, transcript_started_at = now()
   where id = p_job_id;
  return jsonb_build_object('ok', true);
end $$;

create function public.server_claude_transcript_sandbox(p_token text, p_job_id uuid, p_sandbox text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  update public.claude_jobs set transcript_sandbox = left(p_sandbox, 120) where id = p_job_id and transcript_status = 'pending';
end $$;

-- A transcription runs up to the sandbox's 44-minute timeout, so it only counts as stuck after 50.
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
               (j.status = 'running' and j.started_at < now() - case when j.transcript_status = 'pending' then interval '50 minutes' else interval '15 minutes' end) as stuck,
               j.transcript_status
          from public.claude_jobs j left join public.profiles p on p.id = j.user_id
         where j.status in ('queued', 'running') order by j.created_at limit 200) o), '[]'::jsonb));
end $$;

-- The prepared sandbox snapshot (venv + both models), made from /admin/claude. Optional: without it
-- each job installs the transcriber first (about 20 seconds).
create function public.server_claude_transcriber_snapshot(p_token text)
returns text language plpgsql stable security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  return (select s.value from public.claude_settings s where s.key = 'TRANSCRIBE_SNAPSHOT_ID');
end $$;

create function public.server_claude_admin_set_transcriber_snapshot(p_token text, p_snapshot text, p_actor text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  perform claude.assert_actor(p_actor, 'prepare the transcriber');
  if p_snapshot is null or p_snapshot !~ '^snap_[A-Za-z0-9]{8,64}$' then raise exception 'invalid snapshot id' using errcode = '22023'; end if;
  insert into public.claude_settings (key, value, updated_at, updated_by) values ('TRANSCRIBE_SNAPSHOT_ID', p_snapshot, now(), p_actor)
  on conflict (key) do update set value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by;
  return jsonb_build_object('ok', true, 'snapshot', p_snapshot);
end $$;

-- What the sandbox may download: the job's footage key, only while the job waits for its transcript.
create function public.server_claude_transcript_media(p_token text, p_job_id uuid, p_token_hash text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_job public.claude_jobs;
begin
  perform claude.assert_token(p_token);
  select * into v_job from public.claude_jobs where id = p_job_id;
  if not found or v_job.transcript_status is distinct from 'pending' or v_job.transcript_token_hash is distinct from p_token_hash then return null; end if;
  return jsonb_build_object('user_id', v_job.user_id, 'key', v_job.input->'media'->>'key');
end $$;

-- The sandbox's result. On success the transcript is stored and its text joins the job's input;
-- on failure the job is left running for the caller to fail and refund. The token works once.
create function public.server_claude_transcript_finish(p_token text, p_job_id uuid, p_token_hash text, p_transcript jsonb,
                                                       p_text text, p_error text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_job public.claude_jobs;
begin
  perform claude.assert_token(p_token);
  select * into v_job from public.claude_jobs where id = p_job_id for update;
  if not found or v_job.transcript_token_hash is distinct from p_token_hash then return jsonb_build_object('ok', false, 'code', 'not_found'); end if;
  if v_job.transcript_status <> 'pending' or v_job.status <> 'running' then
    return jsonb_build_object('ok', false, 'code', 'already_finished', 'job', claude.job_json(v_job));
  end if;
  if p_transcript is not null then
    if jsonb_typeof(p_transcript) <> 'object' or p_text is null or char_length(p_text) > 400000 then
      raise exception 'invalid transcript' using errcode = '22023';
    end if;
    update public.claude_jobs set transcript = p_transcript, transcript_status = 'done', transcript_token_hash = null,
           input = input || jsonb_build_object('transcript', p_text)
     where id = p_job_id returning * into v_job;
  else
    update public.claude_jobs set transcript_status = 'failed', transcript_token_hash = null,
           error = left(coalesce(p_error, 'Transcription failed.'), 2000)
     where id = p_job_id returning * into v_job;
  end if;
  return jsonb_build_object('ok', true, 'job', claude.job_json(v_job), 'sandbox', v_job.transcript_sandbox);
end $$;

-- The full transcript JSON (word timings included) for the customer who owns the job.
create function public.server_claude_job_transcript(p_token text, p_job_id uuid, p_user_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  return (select j.transcript from public.claude_jobs j where j.id = p_job_id and (p_user_id is null or j.user_id = p_user_id));
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'claude' loop
    execute format('revoke all on function %s from public', f.sig);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on function %s from anon, authenticated', f.sig); end if;
  end loop;
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('server_claude_transcript_begin', 'server_claude_transcript_sandbox',
              'server_claude_transcript_media', 'server_claude_transcript_finish', 'server_claude_job_transcript', 'server_claude_admin_overview',
              'server_claude_transcriber_snapshot', 'server_claude_admin_set_transcriber_snapshot') loop
    execute format('revoke all on function %s from public', f.sig);
    execute format('grant execute on function %s to anon, authenticated', f.sig);
  end loop;
end $$;
