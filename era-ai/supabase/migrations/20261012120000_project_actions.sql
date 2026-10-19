-- Era AI · customer project actions (rename, edit prompt, remove) and MCP/REST listing.
-- Applied to Supabase on 2026-10-12 (project_actions_column, project_actions_remove).
-- Same pattern as before: token-gated security-definer functions; customers
-- never write tables directly. Deleting is a soft delete (deleted_at), so it is
-- reversible by an admin; the app also removes the stored files.

alter table public.projects add column if not exists deleted_at timestamptz;
create index if not exists projects_user_live_idx on public.projects (user_id, created_at desc) where deleted_at is null;

-- Rename a project (owner only).
create or replace function public.server_project_rename(p_token text, p_user_id uuid, p_ref text, p_title text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform private.video_assert_token(p_token);
  if char_length(trim(p_title)) < 1 or char_length(p_title) > 140 then
    return jsonb_build_object('ok', false, 'code', 'invalid_title');
  end if;
  update public.projects set title = trim(p_title), updated_at = now()
   where ref = p_ref and user_id = p_user_id and deleted_at is null;
  if not found then return jsonb_build_object('ok', false, 'code', 'not_found'); end if;
  return jsonb_build_object('ok', true);
end $$;

-- Change the brief of a project our team hasn't started yet (manual queue only).
create or replace function public.server_project_update_prompt(p_token text, p_user_id uuid, p_ref text, p_prompt text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_status text;
begin
  perform private.video_assert_token(p_token);
  if char_length(trim(p_prompt)) < 3 or char_length(p_prompt) > 4000 then
    return jsonb_build_object('ok', false, 'code', 'invalid_prompt');
  end if;
  select status into v_status from public.projects
   where ref = p_ref and user_id = p_user_id and deleted_at is null for update;
  if not found then return jsonb_build_object('ok', false, 'code', 'not_found'); end if;
  if v_status <> 'queued' or exists (select 1 from public.video_jobs where project_ref = p_ref) then
    return jsonb_build_object('ok', false, 'code', 'not_editable');
  end if;
  update public.projects set prompt = trim(p_prompt), updated_at = now() where ref = p_ref;
  return jsonb_build_object('ok', true);
end $$;

-- Soft-delete a project. Refused while it is being made (by our team or the video service).
-- Returns the storage keys the app should remove.
create or replace function public.server_project_remove(p_token text, p_user_id uuid, p_ref text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_project public.projects;
  v_keys jsonb;
begin
  perform private.video_assert_token(p_token);
  select * into v_project from public.projects
   where ref = p_ref and user_id = p_user_id and deleted_at is null for update;
  if not found then return jsonb_build_object('ok', false, 'code', 'not_found'); end if;

  if exists (select 1 from public.video_jobs where project_ref = p_ref
              and status in ('waiting', 'submitting', 'queued', 'in_progress', 'delivering', 'needs_attention')) then
    return jsonb_build_object('ok', false, 'code', 'in_progress');
  end if;
  if not exists (select 1 from public.video_jobs where project_ref = p_ref)
     and v_project.status in ('queued', 'in_production') then
    return jsonb_build_object('ok', false, 'code', 'with_team');
  end if;

  select coalesce(jsonb_agg(k), '[]'::jsonb) into v_keys from (
    select result_key as k from public.video_jobs where project_ref = p_ref and result_key is not null
    union all
    select f->>'key' from jsonb_array_elements(v_project.files) f where f ? 'key'
    union all
    select r->>'key' from public.video_jobs j, jsonb_array_elements(j.reference_files) r where j.project_ref = p_ref and r ? 'key'
  ) keys;

  update public.projects set deleted_at = now(), updated_at = now() where ref = p_ref;
  return jsonb_build_object('ok', true, 'keys', v_keys);
end $$;

-- Projects for API/MCP clients (live ones only), newest first, with the latest version.
create or replace function public.server_list_projects_live(p_token text, p_user_id uuid, p_limit integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform private.video_assert_token(p_token);
  return coalesce((select jsonb_agg(row_to_json(x) order by x.created_at desc) from (
    select p.ref, p.title, p.mode, p.status, p.credits, p.aspect, p.duration_seconds, p.created_at,
           (select j.id from public.video_jobs j where j.project_ref = p.ref order by j.version desc limit 1) as latest_video_id,
           (select max(j.version) from public.video_jobs j where j.project_ref = p.ref) as versions
      from public.projects p
     where p.user_id = p_user_id and p.deleted_at is null
     order by p.created_at desc
     limit least(greatest(p_limit, 1), 100)
  ) x), '[]'::jsonb);
end $$;

-- Is this a live (not deleted) project of this user? Used by the API before showing a video.
create or replace function public.server_project_live(p_token text, p_user_id uuid, p_ref text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform private.video_assert_token(p_token);
  return exists (select 1 from public.projects where ref = p_ref and user_id = p_user_id and deleted_at is null);
end $$;

revoke all on function public.server_project_live(text, uuid, text) from public;
grant execute on function public.server_project_live(text, uuid, text) to anon, authenticated;
revoke all on function public.server_project_rename(text, uuid, text, text) from public;
revoke all on function public.server_project_update_prompt(text, uuid, text, text) from public;
revoke all on function public.server_project_remove(text, uuid, text) from public;
revoke all on function public.server_list_projects_live(text, uuid, integer) from public;
grant execute on function public.server_project_rename(text, uuid, text, text) to anon, authenticated;
grant execute on function public.server_project_update_prompt(text, uuid, text, text) to anon, authenticated;
grant execute on function public.server_project_remove(text, uuid, text) to anon, authenticated;
grant execute on function public.server_list_projects_live(text, uuid, integer) to anon, authenticated;
