-- Stripe Billing: the customer's Stripe ids on their profile, failed payments block new jobs,
-- and a cancelled plan ends with its subscription.
--
-- Applied to Supabase project hwodwdsotsjhkgrwyjno on 2026-10-24.
--
-- 1. profiles.stripe_customer_id / stripe_subscription_id are kept in step with billing.subscriptions
--    (where the ledger already records every provider subscription) by a trigger.
-- 2. claude.payment_blocked: a subscription that is past_due or unpaid, or whose latest first-month or
--    renewal payment failed with no paid payment since, blocks new VIVI jobs and studio projects. Paying
--    (Stripe's retry or a new card in the Customer Portal) lifts it as soon as the paid invoice arrives.
-- 3. When a subscription ends (customer.subscription.deleted, at the end of the paid period after a
--    cancellation), the plan ends: claude.current_plan stops falling back to the last grant, and the
--    unused plan credits expire (operator adjustments are kept), once per subscription.

alter table public.profiles add column stripe_customer_id text check (stripe_customer_id ~ '^cus_[A-Za-z0-9]{1,100}$');
alter table public.profiles add column stripe_subscription_id text check (stripe_subscription_id ~ '^sub_[A-Za-z0-9]{1,100}$');
create index profiles_stripe_customer on public.profiles (stripe_customer_id) where stripe_customer_id is not null;

-- ── 1 + 3. Follow Stripe subscriptions ────────────────────────────────────────

create function claude.follow_subscription() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_plan bigint;
begin
  if new.provider = 'stripe' then
    -- The profile shows the subscription that is live, or else the latest one.
    update public.profiles p
       set stripe_customer_id = coalesce(case when new.customer_ref ~ '^cus_[A-Za-z0-9]{1,100}$' then new.customer_ref end, p.stripe_customer_id),
           stripe_subscription_id = case when new.provider_subscription_id ~ '^sub_[A-Za-z0-9]{1,100}$' then new.provider_subscription_id else p.stripe_subscription_id end
     where p.id = new.user_id
       and (p.stripe_subscription_id is null or p.stripe_subscription_id = new.provider_subscription_id
            or new.status in ('trialing', 'active', 'past_due', 'unpaid', 'paused'));
  end if;

  if new.status in ('canceled', 'expired') and (tg_op = 'INSERT' or old.status not in ('canceled', 'expired'))
     and not exists (select 1 from billing.subscriptions o where o.user_id = new.user_id and o.id <> new.id
                       and o.status in ('trialing', 'active', 'past_due', 'unpaid', 'paused')) then
    select w.plan_tenths into v_plan from public.claude_wallets w where w.user_id = new.user_id;
    if coalesce(v_plan, 0) > 0
       and not exists (select 1 from public.claude_credit_ledger l where l.entry = 'expire' and l.payment_ref = 'ended:' || new.provider || ':' || new.provider_subscription_id) then
      perform claude.move_credits(new.user_id, 'expire', -v_plan, null, new.plan_id, 'ended:' || new.provider || ':' || new.provider_subscription_id,
                                  'system:subscription-ended', 'the plan ended; unused plan credits expire');
    end if;
  end if;
  return new;
end $$;

create trigger subscriptions_follow after insert or update on billing.subscriptions
  for each row execute function claude.follow_subscription();

-- Existing Stripe subscriptions (none yet), so the profile columns start correct.
update public.profiles p
   set stripe_customer_id = s.customer_ref, stripe_subscription_id = s.provider_subscription_id
  from (select distinct on (user_id) user_id, customer_ref, provider_subscription_id from billing.subscriptions
         where provider = 'stripe' and customer_ref ~ '^cus_[A-Za-z0-9]{1,100}$' and provider_subscription_id ~ '^sub_[A-Za-z0-9]{1,100}$'
         order by user_id, (status in ('trialing', 'active', 'past_due', 'unpaid', 'paused')) desc, updated_at desc) s
 where p.id = s.user_id;

-- A plan ends with its subscription: the last grant counts only when no subscription ended after it
-- (operator grants for customers without a subscription keep working as before).
create or replace function claude.current_plan(p_user_id uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select s.plan_id from billing.subscriptions s
      where s.user_id = p_user_id and s.status in ('trialing', 'active', 'past_due')
        and s.plan_id in ('take', 'scene', 'sequence', 'feature', 'studio')
      order by s.updated_at desc limit 1),
    (select l.plan from public.claude_credit_ledger l
      where l.user_id = p_user_id and l.entry = 'grant' and l.created_at > now() - interval '35 days'
        and not exists (select 1 from billing.subscriptions s
                         where s.user_id = p_user_id and s.status in ('canceled', 'expired', 'unpaid')
                           and coalesce(s.ended_at, s.updated_at) >= l.created_at)
      order by l.created_at desc limit 1))
$$;

-- ── 2. Failed payments block new jobs ───────────────────────────────────────

create function claude.payment_blocked(p_user_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from billing.subscriptions s
     where s.user_id = p_user_id
       and (s.status in ('past_due', 'unpaid')
            or (s.status in ('trialing', 'active')
                and exists (select 1 from billing.payment_failures f
                             where f.subscription_id = s.id and f.reason in ('initial', 'renewal')
                               and f.occurred_at > coalesce((select max(p.paid_at) from billing.payments p where p.subscription_id = s.id), '-infinity'::timestamptz)))))
$$;

-- The admission functions are wrapped, not rewritten: the current ones move to the private schema
-- unchanged, and the public names check the payment block first.
alter function public.server_claude_start_job(text, uuid, text, text, uuid, text, jsonb, boolean, jsonb, text, boolean) rename to start_job_admit;
alter function public.start_job_admit(text, uuid, text, text, uuid, text, jsonb, boolean, jsonb, text, boolean) set schema claude;
alter function public.server_create_project(text, uuid, text, text, text, text, text, text, integer, jsonb, jsonb, integer) rename to create_project_admit;
alter function public.create_project_admit(text, uuid, text, text, text, text, text, text, integer, jsonb, jsonb, integer) set schema claude;

create function public.server_claude_start_job(p_token text, p_user_id uuid, p_kind text, p_job_type text, p_parent_job_id uuid,
                                               p_model text, p_est jsonb, p_allow_downgrade boolean, p_input jsonb,
                                               p_client_request_id text default null, p_byok boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  -- A repeated request still returns the job it already made.
  if claude.payment_blocked(p_user_id)
     and not exists (select 1 from public.claude_jobs j where j.user_id = p_user_id and j.client_request_id = p_client_request_id) then
    return claude.refuse('payment_past_due', 'your last plan payment did not go through');
  end if;
  return claude.start_job_admit(p_token, p_user_id, p_kind, p_job_type, p_parent_job_id, p_model, p_est, p_allow_downgrade, p_input,
                                p_client_request_id, p_byok);
end $$;

create function public.server_create_project(p_token text, p_user_id uuid, p_ref text, p_mode text, p_title text, p_prompt text,
                                             p_look_id text, p_aspect text, p_duration integer, p_brief jsonb, p_files jsonb, p_credits integer)
returns json language plpgsql security definer set search_path = '' as $$
begin
  perform claude.assert_token(p_token);
  if claude.payment_blocked(p_user_id) then return json_build_object('ok', false, 'error', 'payment_past_due'); end if;
  return claude.create_project_admit(p_token, p_user_id, p_ref, p_mode, p_title, p_prompt, p_look_id, p_aspect, p_duration, p_brief, p_files, p_credits);
end $$;

-- The wallet tells the app when new jobs are blocked, so it can say why before the customer starts one.
create or replace function public.server_claude_wallet(p_token text, p_user_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_day date := claude.today(); v_plan text := claude.current_plan(p_user_id); k public.claude_byok_keys;
begin
  perform claude.assert_token(p_token);
  select * into k from public.claude_byok_keys where user_id = p_user_id;
  return jsonb_build_object(
    'balance_tenths', coalesce((select w.balance_tenths from public.claude_wallets w where w.user_id = p_user_id), 0),
    'plan_tenths', coalesce((select w.plan_tenths from public.claude_wallets w where w.user_id = p_user_id), 0),
    'plan', v_plan,
    'exports_today', (select count(*) from public.claude_jobs j where j.user_id = p_user_id and j.job_type = 'export' and not j.byok
                        and j.status not in ('failed', 'cancelled') and (j.created_at at time zone 'utc')::date = v_day),
    'export_limit', claude.export_limit(v_plan),
    'byok', jsonb_build_object('allowed', claude.byok_plan(v_plan), 'saved', k.user_id is not null, 'hint', k.hint),
    'payment_blocked', claude.payment_blocked(p_user_id));
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'claude' loop
    execute format('revoke all on function %s from public', f.sig);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on function %s from anon, authenticated', f.sig); end if;
  end loop;
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('server_claude_start_job', 'server_create_project', 'server_claude_wallet') loop
    execute format('revoke all on function %s from public', f.sig);
    execute format('grant execute on function %s to anon, authenticated', f.sig);
  end loop;
end $$;
