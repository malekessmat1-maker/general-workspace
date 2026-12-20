-- SEC-03 (Genesis Phase 5 audit), same fixes as convex/rpc (377edcd).
-- 1. Token-gated sandbox calls refuse a missing token hash, so a row whose hash is null can never be matched
--    by a call that omits it (defence in depth; Era's routes always send one).
-- 2. server_video_job_get takes the owner and returns null for another account's job. It has no caller in src.

create or replace function public.server_claude_render_media(p_token text, p_render_id uuid, p_token_hash text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_r public.claude_renders;
begin
  perform claude.assert_token(p_token);
  select * into v_r from public.claude_renders where id = p_render_id;
  if p_token_hash is null or not found or v_r.status not in ('queued', 'rendering') or v_r.token_hash is distinct from p_token_hash or v_r.media_key is null then return null; end if;
  return jsonb_build_object('user_id', v_r.user_id, 'key', v_r.media_key);
end $$;

create or replace function public.server_claude_render_finish(p_token text, p_render_id uuid, p_token_hash text, p_ok boolean, p_mock boolean,
                                                   p_output_key text, p_output_bytes bigint, p_duration numeric, p_error text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_r public.claude_renders;
begin
  perform claude.assert_token(p_token);
  select * into v_r from public.claude_renders where id = p_render_id for update;
  if p_token_hash is null or not found or v_r.token_hash is distinct from p_token_hash then return jsonb_build_object('ok', false, 'code', 'not_found'); end if;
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

create or replace function public.server_claude_transcript_media(p_token text, p_job_id uuid, p_token_hash text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_job public.claude_jobs;
begin
  perform claude.assert_token(p_token);
  select * into v_job from public.claude_jobs where id = p_job_id;
  if p_token_hash is null or not found or v_job.transcript_status is distinct from 'pending' or v_job.transcript_token_hash is distinct from p_token_hash then return null; end if;
  return jsonb_build_object('user_id', v_job.user_id, 'key', v_job.input->'media'->>'key');
end $$;

create or replace function public.server_claude_transcript_finish(p_token text, p_job_id uuid, p_token_hash text, p_transcript jsonb,
                                                       p_text text, p_error text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_job public.claude_jobs;
begin
  perform claude.assert_token(p_token);
  select * into v_job from public.claude_jobs where id = p_job_id for update;
  if p_token_hash is null or not found or v_job.transcript_token_hash is distinct from p_token_hash then return jsonb_build_object('ok', false, 'code', 'not_found'); end if;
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

drop function if exists public.server_video_job_get(text, uuid);
create function public.server_video_job_get(p_token text, p_id uuid, p_user_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_job public.video_jobs;
begin
  perform private.video_assert_token(p_token);
  if p_user_id is null then return null; end if;
  select * into v_job from public.video_jobs where id = p_id and user_id = p_user_id;
  if not found then return null; end if;
  return private.video_job_json(v_job);
end $$;
revoke all on function public.server_video_job_get(text, uuid, uuid) from public;
grant execute on function public.server_video_job_get(text, uuid, uuid) to anon, authenticated;
