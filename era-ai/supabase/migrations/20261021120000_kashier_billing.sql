-- Kashier: Era-run monthly billing on a saved card.
--
-- Applied to Supabase project hwodwdsotsjhkgrwyjno on 2026-10-24 (after 20261020120000_stripe_billing.sql).
--
-- Kashier has no subscriptions API: the customer pays the first month on Kashier's hosted page,
-- which saves the card (a token under a recurring agreement), and Era charges that token each month.
-- The ledger is unchanged: Era turns each Kashier result into the same normalized events Stripe
-- produces (billing.subscriptions, billing.payments, failures, refunds), so credits are granted,
-- reset, revoked and blocked by exactly the same rules. These tables only hold what Kashier needs:
--   kashier_checkouts  every hosted checkout Era started (the order id is the only thing Kashier
--                      echoes back, so the user, plan and amount come from here, never from the request)
--   kashier_cards      the saved card token and agreement per subscription (no card data)
--   kashier_renewals   every renewal charge attempt; at most one open attempt per period, so a
--                      charge whose outcome is unknown is never repeated with a new order id

create table billing.kashier_checkouts (
  order_id          text primary key check (order_id ~ '^era-[sf]-[a-z0-9-]{8,60}$'),
  kind              text not null check (kind in ('subscribe', 'recover')),
  user_id           uuid not null references public.profiles(id),
  plan_id           text not null check (plan_id in ('take', 'scene', 'sequence', 'feature', 'studio')),
  amount_cents      bigint not null check (amount_cents > 0),
  currency          text not null check (currency ~ '^[A-Z]{3}$'),
  subscription_ref  text not null check (subscription_ref ~ '^ksub_[a-z0-9]{16,40}$'),
  -- recover: the unpaid period this checkout settles
  period_end        timestamptz,
  status            text not null default 'open' check (status in ('open', 'paid')),
  created_at        timestamptz not null default now(),
  paid_at           timestamptz
);
create index kashier_checkouts_user on billing.kashier_checkouts (user_id, created_at desc);

create table billing.kashier_cards (
  subscription_ref   text primary key check (subscription_ref ~ '^ksub_[a-z0-9]{16,40}$'),
  user_id            uuid not null references public.profiles(id),
  customer_reference text not null check (char_length(customer_reference) between 1 and 100),
  card_token         text check (char_length(card_token) between 1 and 200),
  agreement_id       text check (char_length(agreement_id) <= 200),
  masked_card        text check (char_length(masked_card) <= 40),
  updated_at         timestamptz not null default now()
);

create table billing.kashier_renewals (
  order_id          text primary key check (order_id ~ '^era-r-[a-z0-9-]{8,60}$'),
  subscription_ref  text not null references billing.kashier_cards(subscription_ref),
  period_end        timestamptz not null,
  attempt           integer not null check (attempt between 1 and 10),
  amount_cents      bigint not null check (amount_cents > 0),
  state             text not null default 'pending' check (state in ('pending', 'paid', 'failed', 'unknown')),
  detail            text check (char_length(detail) <= 500),
  created_at        timestamptz not null default now(),
  finished_at       timestamptz,
  unique (subscription_ref, period_end, attempt)
);
-- One open attempt per period: a charge in flight (or of unknown outcome) blocks the next one.
create unique index kashier_renewals_one_open on billing.kashier_renewals (subscription_ref, period_end) where state in ('pending', 'unknown');
-- A period is paid once.
create unique index kashier_renewals_paid_once on billing.kashier_renewals (subscription_ref, period_end) where state = 'paid';

-- ── Entry points (token-gated) ──────────────────────────────────────────────

create function public.server_billing_kashier_checkout_create(p_token text, p_order_id text, p_kind text, p_user_id uuid, p_plan_id text,
                                                              p_amount_cents bigint, p_currency text, p_subscription_ref text, p_period_end timestamptz)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform billing.assert_token(p_token);
  insert into billing.kashier_checkouts (order_id, kind, user_id, plan_id, amount_cents, currency, subscription_ref, period_end)
  values (p_order_id, p_kind, p_user_id, p_plan_id, p_amount_cents, p_currency, p_subscription_ref, p_period_end);
  return jsonb_build_object('ok', true);
end $$;

create function public.server_billing_kashier_checkout(p_token text, p_order_id text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform billing.assert_token(p_token);
  return (select to_jsonb(c) from billing.kashier_checkouts c where c.order_id = p_order_id);
end $$;

create function public.server_billing_kashier_checkout_paid(p_token text, p_order_id text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform billing.assert_token(p_token);
  update billing.kashier_checkouts set status = 'paid', paid_at = coalesce(paid_at, now()) where order_id = p_order_id;
  return jsonb_build_object('ok', found);
end $$;

create function public.server_billing_kashier_card_save(p_token text, p_subscription_ref text, p_user_id uuid, p_customer_reference text,
                                                        p_card_token text, p_agreement_id text, p_masked_card text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v billing.kashier_cards;
begin
  perform billing.assert_token(p_token);
  select * into v from billing.kashier_cards where subscription_ref = p_subscription_ref for update;
  if found and v.user_id <> p_user_id then raise exception 'subscription belongs to another account' using errcode = '42501'; end if;
  insert into billing.kashier_cards (subscription_ref, user_id, customer_reference, card_token, agreement_id, masked_card)
  values (p_subscription_ref, p_user_id, p_customer_reference, p_card_token, p_agreement_id, p_masked_card)
  on conflict (subscription_ref) do update
     set card_token = coalesce(excluded.card_token, billing.kashier_cards.card_token),
         agreement_id = coalesce(excluded.agreement_id, billing.kashier_cards.agreement_id),
         masked_card = coalesce(excluded.masked_card, billing.kashier_cards.masked_card),
         updated_at = now();
  return jsonb_build_object('ok', true);
end $$;

create function public.server_billing_kashier_card(p_token text, p_subscription_ref text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform billing.assert_token(p_token);
  return (select to_jsonb(c) from billing.kashier_cards c where c.subscription_ref = p_subscription_ref);
end $$;

-- Kashier subscriptions whose paid period has ended: to renew (with this period's attempts so far),
-- or to end (cancelled at period end, or unpaid with no retries left is decided by the caller).
create function public.server_billing_kashier_due(p_token text, p_now timestamptz, p_limit integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform billing.assert_token(p_token);
  return coalesce((select jsonb_agg(x) from (
    select jsonb_build_object(
             'subscription_ref', s.provider_subscription_id, 'user_id', s.user_id, 'plan_id', s.plan_id, 'status', s.status,
             'current_period_end', s.current_period_end, 'cancel_at_period_end', s.cancel_at_period_end,
             'customer_reference', c.customer_reference, 'card_token', c.card_token, 'agreement_id', c.agreement_id,
             'failed_attempts', (select count(*) from billing.kashier_renewals r where r.subscription_ref = s.provider_subscription_id
                                   and r.period_end = s.current_period_end and r.state = 'failed'),
             'last_attempt_at', (select max(r.created_at) from billing.kashier_renewals r where r.subscription_ref = s.provider_subscription_id
                                   and r.period_end = s.current_period_end),
             'open_attempt', (select r.order_id from billing.kashier_renewals r where r.subscription_ref = s.provider_subscription_id
                                and r.period_end = s.current_period_end and r.state in ('pending', 'unknown')),
             'open_since', (select r.created_at from billing.kashier_renewals r where r.subscription_ref = s.provider_subscription_id
                              and r.period_end = s.current_period_end and r.state in ('pending', 'unknown'))) x
      from billing.subscriptions s left join billing.kashier_cards c on c.subscription_ref = s.provider_subscription_id
     where s.provider = 'kashier' and s.status in ('active', 'past_due', 'trialing') and s.current_period_end <= p_now
     order by s.current_period_end
     limit greatest(least(coalesce(p_limit, 50), 500), 1)) d), '[]'::jsonb);
end $$;

-- Starts one renewal attempt. Refused while another attempt for the period is open, or once it is paid.
create function public.server_billing_kashier_renewal_begin(p_token text, p_order_id text, p_subscription_ref text, p_period_end timestamptz,
                                                            p_attempt integer, p_amount_cents bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform billing.assert_token(p_token);
  if exists (select 1 from billing.kashier_renewals where subscription_ref = p_subscription_ref and period_end = p_period_end
               and state in ('pending', 'unknown', 'paid')) then
    return jsonb_build_object('ok', false, 'code', 'attempt_open_or_paid');
  end if;
  insert into billing.kashier_renewals (order_id, subscription_ref, period_end, attempt, amount_cents)
  values (p_order_id, p_subscription_ref, p_period_end, p_attempt, p_amount_cents)
  on conflict do nothing;
  return jsonb_build_object('ok', found);
end $$;

-- Records an attempt's outcome. A final state is never changed back (a late webhook only confirms it),
-- except that an unknown outcome is settled by whatever Kashier reports.
create function public.server_billing_kashier_renewal_finish(p_token text, p_order_id text, p_state text, p_detail text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v billing.kashier_renewals;
begin
  perform billing.assert_token(p_token);
  if p_state not in ('paid', 'failed', 'unknown') then raise exception 'invalid state' using errcode = '22023'; end if;
  select * into v from billing.kashier_renewals where order_id = p_order_id for update;
  if not found then return jsonb_build_object('ok', false, 'code', 'not_found'); end if;
  if v.state in ('paid', 'failed') then return jsonb_build_object('ok', true, 'changed', false, 'state', v.state, 'renewal', to_jsonb(v)); end if;
  update billing.kashier_renewals set state = p_state, detail = left(p_detail, 500), finished_at = case when p_state = 'unknown' then null else now() end
   where order_id = p_order_id returning * into v;
  return jsonb_build_object('ok', true, 'changed', true, 'state', v.state, 'renewal', to_jsonb(v));
end $$;

-- The renewal attempt for a period that is still waiting for Kashier's answer, if any.
create function public.server_billing_kashier_open_attempt(p_token text, p_subscription_ref text, p_period_end timestamptz)
returns text language plpgsql stable security definer set search_path = '' as $$
begin
  perform billing.assert_token(p_token);
  return (select r.order_id from billing.kashier_renewals r where r.subscription_ref = p_subscription_ref and r.period_end = p_period_end
            and r.state in ('pending', 'unknown'));
end $$;

create function public.server_billing_kashier_renewal(p_token text, p_order_id text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform billing.assert_token(p_token);
  return (select to_jsonb(r) from billing.kashier_renewals r where r.order_id = p_order_id);
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname like 'server\_billing\_kashier\_%' loop
    execute format('revoke all on function %s from public', f.sig);
    execute format('grant execute on function %s to anon, authenticated', f.sig);
  end loop;
end $$;
