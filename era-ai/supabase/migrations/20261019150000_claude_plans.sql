-- Claude studio plans: the five monthly tiers replace Starter and Pro (no grants had been made).
--
-- Applied to production 2026-10-19 with the owner's approval.
--
-- Credits per paid month (stored in tenths): Take 12 (120) · Scene 26 (260) · Sequence 70 (700) ·
-- Feature 220 (2200) · Studio 600 (6000). Credits are the only cap: there is no export allowance.
--
-- No rollover: a wallet tracks how much of its balance came from plan grants (plan_tenths). At each
-- paid renewal that part expires (an 'expire' ledger row) before the new month is granted. Jobs spend
-- plan credits first; operator adjustments are never expired.
-- An upgrade grants only the difference between the two plans' monthly credits.
-- A refunded or charged-back payment revokes what it granted, as far as the balance allows; the
-- part already spent is reported back (shortfall_tenths) for a person to follow up.

alter table public.claude_wallets add column plan_tenths bigint not null default 0;
alter table public.claude_wallets add constraint claude_wallets_plan_within_balance check (plan_tenths >= 0 and plan_tenths <= balance_tenths);

alter table public.claude_credit_ledger drop constraint claude_credit_ledger_plan_check;
alter table public.claude_credit_ledger add constraint claude_credit_ledger_plan_check
  check (plan in ('take', 'scene', 'sequence', 'feature', 'studio'));
alter table public.claude_credit_ledger drop constraint claude_credit_ledger_entry_check;
alter table public.claude_credit_ledger add constraint claude_credit_ledger_entry_check
  check (entry in ('grant', 'charge', 'refund', 'adjust', 'expire', 'revoke'));
create unique index claude_ledger_revoke_once on public.claude_credit_ledger (payment_ref) where entry = 'revoke';

-- Monthly credits per plan, in tenths (null for an unknown plan).
create function claude.plan_tenths(p_plan text) returns integer
language sql immutable set search_path = '' as $$
  select case p_plan when 'take' then 120 when 'scene' then 260 when 'sequence' then 700
                     when 'feature' then 2200 when 'studio' then 6000 end
$$;

-- Same signature as before; now also keeps plan_tenths: grants add to it, charges spend it first,
-- refunds give it back (never above the balance), negative adjustments trim it, expiry clears it.
create or replace function claude.move_credits(p_user_id uuid, p_entry text, p_delta bigint, p_job_id uuid, p_plan text, p_payment_ref text,
                                               p_actor text, p_reason text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_w public.claude_wallets := claude.lock_wallet(p_user_id); v_after bigint; v_plan bigint;
begin
  v_after := v_w.balance_tenths + p_delta;
  if v_after < 0 then raise exception 'insufficient credits' using errcode = '22023'; end if;
  v_plan := case p_entry
    when 'grant' then v_w.plan_tenths + p_delta
    when 'charge' then greatest(v_w.plan_tenths + p_delta, 0)
    when 'refund' then v_w.plan_tenths + p_delta
    when 'expire' then v_w.plan_tenths + p_delta
    when 'revoke' then v_w.plan_tenths + p_delta
    else v_w.plan_tenths end;
  v_plan := least(greatest(v_plan, 0), v_after);
  update public.claude_wallets set balance_tenths = v_after, plan_tenths = v_plan, updated_at = now() where user_id = p_user_id;
  insert into public.claude_credit_ledger (user_id, entry, delta_tenths, balance_after, job_id, plan, payment_ref, actor, reason)
  values (p_user_id, p_entry, p_delta, v_after, p_job_id, p_plan, p_payment_ref, p_actor, p_reason);
  return v_after;
end $$;

-- The Starter/Pro grant is retired, not dropped: renamed into the private schema with no grants.
alter function public.server_claude_grant_plan(text, uuid, text, text, text) rename to retired_grant_plan_starter_pro;
alter function public.retired_grant_plan_starter_pro(text, uuid, text, text, text) set schema claude;

-- A paid month's credits, once per payment reference.
--   p_kind 'initial'  the first month: the plan's credits
--          'renewal'  unused plan credits expire, then the plan's credits
--          'upgrade'  the difference between p_plan and p_from_plan (nothing if not more)
create function public.server_claude_grant_plan(p_token text, p_user_id uuid, p_plan text, p_payment_ref text, p_actor text,
                                                p_kind text default 'initial', p_from_plan text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_amount integer := claude.plan_tenths(p_plan); v_w public.claude_wallets; v_balance bigint; v_expired bigint := 0;
begin
  perform claude.assert_token(p_token);
  perform claude.assert_actor(p_actor, 'plan payment');
  if v_amount is null then raise exception 'unknown plan' using errcode = '22023'; end if;
  if p_kind is null or p_kind not in ('initial', 'renewal', 'upgrade') then raise exception 'unknown payment kind' using errcode = '22023'; end if;
  if p_kind = 'upgrade' and claude.plan_tenths(p_from_plan) is null then raise exception 'an upgrade needs the plan it upgrades from' using errcode = '22023'; end if;
  if p_payment_ref is null or char_length(btrim(p_payment_ref)) = 0 or char_length(p_payment_ref) > 200 then
    raise exception 'a payment reference is required' using errcode = '22023';
  end if;
  v_w := claude.lock_wallet(p_user_id);
  if exists (select 1 from public.claude_credit_ledger where payment_ref = p_payment_ref and entry in ('grant', 'expire')) then
    return jsonb_build_object('ok', true, 'duplicate', true, 'balance_tenths', v_w.balance_tenths);
  end if;
  if p_kind = 'upgrade' then v_amount := greatest(v_amount - claude.plan_tenths(p_from_plan), 0); end if;
  if p_kind = 'renewal' and v_w.plan_tenths > 0 then
    v_expired := v_w.plan_tenths;
    perform claude.move_credits(p_user_id, 'expire', -v_expired, null, p_plan, p_payment_ref, p_actor, 'unused plan credits expire at renewal');
  end if;
  v_balance := (select balance_tenths from public.claude_wallets where user_id = p_user_id);
  if v_amount > 0 then
    v_balance := claude.move_credits(p_user_id, 'grant', v_amount, null, p_plan, p_payment_ref, p_actor, 'plan payment (' || p_kind || ')');
  end if;
  return jsonb_build_object('ok', true, 'duplicate', false, 'granted_tenths', v_amount, 'expired_tenths', v_expired, 'balance_tenths', v_balance);
end $$;

-- Takes back a refunded or charged-back payment's credits, once per payment reference.
create function public.server_claude_revoke_payment(p_token text, p_payment_ref text, p_actor text, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_grant public.claude_credit_ledger; v_w public.claude_wallets; v_take bigint;
begin
  perform claude.assert_token(p_token);
  perform claude.assert_actor(p_actor, p_reason);
  select * into v_grant from public.claude_credit_ledger where entry = 'grant' and payment_ref = p_payment_ref;
  if not found then return jsonb_build_object('ok', true, 'granted', false); end if;
  v_w := claude.lock_wallet(v_grant.user_id);
  if exists (select 1 from public.claude_credit_ledger where entry = 'revoke' and payment_ref = p_payment_ref) then
    return jsonb_build_object('ok', true, 'duplicate', true, 'user_id', v_grant.user_id, 'balance_tenths', v_w.balance_tenths);
  end if;
  v_take := least(v_grant.delta_tenths, v_w.balance_tenths);
  if v_take > 0 then
    perform claude.move_credits(v_grant.user_id, 'revoke', -v_take, null, v_grant.plan, p_payment_ref, p_actor, p_reason);
  end if;
  return jsonb_build_object('ok', true, 'duplicate', false, 'user_id', v_grant.user_id, 'revoked_tenths', v_take,
    'shortfall_tenths', v_grant.delta_tenths - v_take, 'balance_tenths', v_w.balance_tenths - v_take);
end $$;

create or replace function public.server_claude_wallet(p_token text, p_user_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_day date := claude.today();
begin
  perform claude.assert_token(p_token);
  return jsonb_build_object(
    'balance_tenths', coalesce((select w.balance_tenths from public.claude_wallets w where w.user_id = p_user_id), 0),
    'plan_tenths', coalesce((select w.plan_tenths from public.claude_wallets w where w.user_id = p_user_id), 0),
    'exports_today', (select count(*) from public.claude_jobs j where j.user_id = p_user_id and j.job_type = 'export'
                        and j.status not in ('failed', 'cancelled') and (j.created_at at time zone 'utc')::date = v_day),
    'export_limit', 5);
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'claude' loop
    execute format('revoke all on function %s from public', f.sig);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on function %s from anon, authenticated', f.sig); end if;
  end loop;
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('server_claude_grant_plan', 'server_claude_revoke_payment', 'server_claude_wallet') loop
    execute format('revoke all on function %s from public', f.sig);
    execute format('grant execute on function %s to anon, authenticated', f.sig);
  end loop;
end $$;
