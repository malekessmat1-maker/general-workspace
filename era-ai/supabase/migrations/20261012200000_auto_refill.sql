-- Era AI · auto-refill. When a customer buys a pack with auto-refill on, the
-- Applied to Supabase on 2026-10-12.
-- saved Stripe card is stored here (ids only — no card data). When their
-- balance can no longer start a project, the same pack is bought again.
create table if not exists private.auto_refill (
  user_id           uuid primary key references public.profiles(id) on delete cascade,
  product_id        text not null check (product_id in ('take', 'scene', 'sequence', 'feature', 'studio')),
  customer_id       text not null check (customer_id ~ '^cus_'),
  payment_method_id text not null check (payment_method_id ~ '^pm_'),
  active            boolean not null default true,
  charging_until    timestamptz,
  claim_key         text,
  failures          integer not null default 0,
  last_error        text,
  last_charged_at   timestamptz,
  updated_at        timestamptz not null default now()
);
alter table private.auto_refill enable row level security;

create or replace function public.server_auto_refill_save(p_token text, p_user_id uuid, p_product_id text, p_customer_id text, p_payment_method_id text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.video_assert_token(p_token);
  insert into private.auto_refill (user_id, product_id, customer_id, payment_method_id, active, failures, last_error, updated_at)
  values (p_user_id, p_product_id, p_customer_id, p_payment_method_id, true, 0, null, now())
  on conflict (user_id) do update set product_id = excluded.product_id, customer_id = excluded.customer_id,
    payment_method_id = excluded.payment_method_id, active = true, failures = 0, last_error = null, updated_at = now();
end $$;

-- What the customer sees in Settings (no Stripe ids).
create or replace function public.server_auto_refill_status(p_token text, p_user_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r private.auto_refill;
begin
  perform private.video_assert_token(p_token);
  select * into r from private.auto_refill where user_id = p_user_id;
  if not found then return null; end if;
  return jsonb_build_object('product_id', r.product_id, 'active', r.active, 'last_error', r.last_error, 'last_charged_at', r.last_charged_at);
end $$;

create or replace function public.server_auto_refill_set_active(p_token text, p_user_id uuid, p_active boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform private.video_assert_token(p_token);
  update private.auto_refill set active = p_active, failures = case when p_active then 0 else failures end,
         last_error = case when p_active then null else last_error end, updated_at = now()
   where user_id = p_user_id;
  return found;
end $$;

-- Claims a refill when the balance can't start a project. One claim per 10
-- minutes per customer, so parallel requests never charge twice.
create or replace function public.server_auto_refill_claim(p_token text, p_user_id uuid, p_threshold integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r private.auto_refill;
  v_balance integer;
  v_key text;
begin
  perform private.video_assert_token(p_token);
  select * into r from private.auto_refill where user_id = p_user_id for update;
  if not found or not r.active then return null; end if;
  if r.charging_until is not null and r.charging_until > now() then return null; end if;
  if exists (select 1 from public.profiles where id = p_user_id and unlimited) then return null; end if;
  select coalesce(sum(delta), 0) into v_balance from public.credit_ledger where user_id = p_user_id;
  if v_balance >= p_threshold then return null; end if;
  v_key := 'refill_' || replace(p_user_id::text, '-', '') || '_' || floor(extract(epoch from now()))::bigint;
  update private.auto_refill set charging_until = now() + interval '10 minutes', claim_key = v_key, updated_at = now() where user_id = p_user_id;
  return jsonb_build_object('product_id', r.product_id, 'customer_id', r.customer_id, 'payment_method_id', r.payment_method_id, 'claim_key', v_key, 'balance', v_balance);
end $$;

create or replace function public.server_auto_refill_finish(p_token text, p_user_id uuid, p_ok boolean, p_error text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.video_assert_token(p_token);
  if p_ok then
    update private.auto_refill set charging_until = null, failures = 0, last_error = null, last_charged_at = now(), updated_at = now() where user_id = p_user_id;
  else
    -- A failed charge turns auto-refill off; the customer turns it back on after fixing their card.
    update private.auto_refill set charging_until = null, failures = failures + 1, active = false, last_error = left(p_error, 200), updated_at = now() where user_id = p_user_id;
  end if;
end $$;

revoke all on function public.server_auto_refill_save(text, uuid, text, text, text) from public;
revoke all on function public.server_auto_refill_status(text, uuid) from public;
revoke all on function public.server_auto_refill_set_active(text, uuid, boolean) from public;
revoke all on function public.server_auto_refill_claim(text, uuid, integer) from public;
revoke all on function public.server_auto_refill_finish(text, uuid, boolean, text) from public;
grant execute on function public.server_auto_refill_save(text, uuid, text, text, text) to anon, authenticated;
grant execute on function public.server_auto_refill_status(text, uuid) to anon, authenticated;
grant execute on function public.server_auto_refill_set_active(text, uuid, boolean) to anon, authenticated;
grant execute on function public.server_auto_refill_claim(text, uuid, integer) to anon, authenticated;
grant execute on function public.server_auto_refill_finish(text, uuid, boolean, text) to anon, authenticated;
