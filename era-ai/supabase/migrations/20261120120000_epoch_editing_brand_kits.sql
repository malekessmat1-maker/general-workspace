-- Epoch editing options and creators' brand kits (docs/claude/README.md, "Epoch features" → `editing`).
--
-- NOT APPLIED. Written 2026-11-20 on branch claude/vibrant-pascal-ikc1qk for the owner to review and apply (preview
-- first), after 20261027180000_epoch_features.sql. Nothing in the app reads these objects unless EPOCH_API_URL and
-- EPOCH_SERVICE_TOKEN are set and the `editing` feature is on for the customer, so the code is safe to deploy before
-- this migration; the brand kit page then says it can't be read and edits carry no brand.
--
--   * profiles.epoch_features may now also hold 'editing' (the style library, brand kit, music, caption placement
--     and joined takes).
--   * public.brand_kits: one brand kit per customer (colours, fonts, roundness, the logo's storage key). The owner
--     can read their own row; writes go through server_brand_kit_set only.
--
-- Same patterns as the earlier migrations: RLS on, functions security definer with search_path '', every public
-- function checks ERA_SERVER_TOKEN (claude.assert_token) first.

-- ── The `editing` feature ────────────────────────────────────────────────────

do $$ declare c record; begin
  for c in select con.conname from pg_constraint con
             join pg_attribute a on a.attrelid = con.conrelid and a.attnum = any (con.conkey)
            where con.conrelid = 'public.profiles'::regclass and con.contype = 'c' and a.attname = 'epoch_features' loop
    execute format('alter table public.profiles drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.profiles add constraint profiles_epoch_features_check
  check (epoch_features is null or epoch_features <@ array['voice', 'dub', 'lipsync', 'languages', 'export', 'editing']::text[]);

create or replace function public.server_epoch_set_features(p_token text, p_user_id uuid, p_features text[])
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  if p_features is not null and not (p_features <@ array['voice', 'dub', 'lipsync', 'languages', 'export', 'editing']::text[]) then
    raise exception 'invalid feature' using errcode = '22023';
  end if;
  -- null follows EPOCH_FEATURES again; an empty list means "none" for this customer
  update public.profiles
     set epoch_features = case when p_features is null then null
                               else coalesce((select array_agg(distinct f order by f) from unnest(p_features) f), '{}'::text[]) end
   where id = p_user_id;
  if not found then raise exception 'user not found' using errcode = 'P0002'; end if;
end $$;

-- ── Brand kits ───────────────────────────────────────────────────────────────

create table if not exists public.brand_kits (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  -- shape checked by Era (src/lib/epoch/editing.ts brandKitSchema); here only that it is a small object
  kit        jsonb not null check (jsonb_typeof(kit) = 'object' and pg_column_size(kit) <= 4000),
  updated_at timestamptz not null default now()
);
alter table public.brand_kits enable row level security;
revoke all on public.brand_kits from anon, authenticated;
grant select on public.brand_kits to authenticated;
drop policy if exists brand_kits_owner_read on public.brand_kits;
create policy brand_kits_owner_read on public.brand_kits for select to authenticated using (user_id = auth.uid());

-- The customer's kit, or null.
create or replace function public.server_brand_kit_get(p_token text, p_user_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  return (select kit from public.brand_kits where user_id = p_user_id);
end $$;

-- Saves the customer's kit (null deletes it) and returns what is stored now.
create or replace function public.server_brand_kit_set(p_token text, p_user_id uuid, p_kit jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  if p_kit is null then
    delete from public.brand_kits where user_id = p_user_id;
    return null;
  end if;
  if jsonb_typeof(p_kit) <> 'object' or pg_column_size(p_kit) > 4000 then raise exception 'invalid brand kit' using errcode = '22023'; end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then raise exception 'user not found' using errcode = 'P0002'; end if;
  insert into public.brand_kits (user_id, kit, updated_at) values (p_user_id, p_kit, now())
    on conflict (user_id) do update set kit = excluded.kit, updated_at = now();
  return p_kit;
end $$;

do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('server_epoch_set_features', 'server_brand_kit_get', 'server_brand_kit_set') loop
    execute format('revoke all on function %s from public', f.sig);
    execute format('grant execute on function %s to anon, authenticated', f.sig);
  end loop;
end $$;
