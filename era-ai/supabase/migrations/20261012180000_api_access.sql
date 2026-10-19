-- Era AI · API access entitlement. Applied to Supabase on 2026-10-12.
-- API keys, the MCP server and connected apps are included with the Sequence,
-- Feature and Studio packs, or unlocked once with the "api_access" product.
-- Admins / unlimited accounts always have access.
create or replace function public.server_api_entitled(p_token text, p_user_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform private.video_assert_token(p_token);
  return exists (select 1 from public.profiles where id = p_user_id and (unlimited or is_admin))
      or exists (select 1 from public.orders where user_id = p_user_id
                 and product_id in ('sequence', 'feature', 'studio', 'api_access'));
end $$;

revoke all on function public.server_api_entitled(text, uuid) from public;
grant execute on function public.server_api_entitled(text, uuid) to anon, authenticated;
