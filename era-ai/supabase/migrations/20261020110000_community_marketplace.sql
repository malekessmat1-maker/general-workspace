-- Community marketplace: public previews, private DNA, immutable sale ledger and email payout requests.
create extension if not exists pgcrypto;

create table if not exists public.community_templates (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references auth.users(id) on delete cascade,
  creator_name text not null check (char_length(creator_name) between 2 and 70),
  title text not null check (char_length(title) between 3 and 90),
  description text not null default '' check (char_length(description) <= 1200),
  category text not null default 'Other' check (char_length(category) <= 50),
  tags text[] not null default '{}'::text[] check (cardinality(tags) <= 8),
  price_cents integer not null default 0 check (price_cents = 0 or price_cents between 300 and 100000),
  thumbnail_url text check (thumbnail_url is null or char_length(thumbnail_url) <= 1000),
  preview_video_url text check (preview_video_url is null or char_length(preview_video_url) <= 1000),
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists community_templates_public on public.community_templates (published, created_at desc);
create index if not exists community_templates_creator on public.community_templates (creator_id, created_at desc);

create table if not exists public.community_template_dna (
  template_id uuid primary key references public.community_templates(id) on delete cascade,
  dna jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.community_sales (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.community_templates(id) on delete restrict,
  buyer_id uuid not null references auth.users(id) on delete restrict,
  creator_id uuid not null references auth.users(id) on delete restrict,
  stripe_session_id text not null unique,
  gross_cents integer not null check (gross_cents > 0),
  platform_fee_cents integer not null check (platform_fee_cents >= 0),
  creator_earnings_cents integer not null check (creator_earnings_cents >= 0),
  status text not null default 'paid' check (status in ('paid','refunded','disputed')),
  created_at timestamptz not null default now(),
  unique(template_id, buyer_id)
);
create index if not exists community_sales_creator on public.community_sales (creator_id, status);
create index if not exists community_sales_buyer on public.community_sales (buyer_id, status);

create table if not exists public.community_withdrawals (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references auth.users(id) on delete restrict,
  amount_cents integer not null check (amount_cents > 0),
  status text not null default 'requested' check (status in ('requested', 'approved', 'paid', 'rejected')),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index if not exists community_withdrawals_creator on public.community_withdrawals (creator_id, status);

alter table public.community_templates enable row level security;
alter table public.community_template_dna enable row level security;
alter table public.community_sales enable row level security;
alter table public.community_withdrawals enable row level security;

create policy "Browse public community templates" on public.community_templates for select
  to anon, authenticated using (published or creator_id = (select auth.uid()));
create policy "Creators publish templates" on public.community_templates for insert
  to authenticated with check (creator_id = (select auth.uid()));
create policy "Creators edit their templates" on public.community_templates for update
  to authenticated using (creator_id = (select auth.uid())) with check (creator_id = (select auth.uid()));

create policy "Read owned, free or purchased DNA" on public.community_template_dna for select
  to authenticated using (
    exists (
      select 1 from public.community_templates t
      where t.id = template_id and (
        t.creator_id = (select auth.uid())
        or (t.published and t.price_cents = 0)
        or exists (
          select 1 from public.community_sales s
          where s.template_id = t.id and s.buyer_id = (select auth.uid()) and s.status = 'paid'
        )
      )
    )
  );
create policy "Publish your DNA" on public.community_template_dna for insert
  to authenticated with check (
    exists (
      select 1 from public.community_templates t
      where t.id = template_id and t.creator_id = (select auth.uid())
    )
  );
create policy "Read own marketplace sales" on public.community_sales for select
  to authenticated using (buyer_id = (select auth.uid()) or creator_id = (select auth.uid()));
create policy "Read own payout requests" on public.community_withdrawals for select
  to authenticated using (creator_id = (select auth.uid()));

-- Only the signed Stripe webhook (server token + price checked against signed session)
-- can record a purchase; no client insert or permission to forge earnings.
create or replace function public.server_community_complete_purchase(
  p_token text, p_session_id text, p_template_id uuid, p_buyer_id uuid,
  p_paid_cents integer, p_agreed_cents integer
) returns boolean language plpgsql security definer set search_path = '' as $$
declare v_creator uuid; v_fee integer;
begin
  perform private.check_token(p_token);
  if p_paid_cents < 300 or p_paid_cents <> p_agreed_cents or char_length(p_session_id) > 255
  then raise exception 'Invalid verified checkout amount'; end if;
  select creator_id into v_creator from public.community_templates where id = p_template_id;
  if v_creator is null or v_creator = p_buyer_id then raise exception 'Invalid marketplace sale'; end if;
  v_fee := (p_paid_cents + 5) / 10;
  insert into public.community_sales
    (template_id, buyer_id, creator_id, stripe_session_id, gross_cents, platform_fee_cents, creator_earnings_cents)
  values (p_template_id, p_buyer_id, v_creator, p_session_id, p_paid_cents, v_fee, p_paid_cents - v_fee)
  on conflict do nothing;
  return found;
end
$$;
revoke all on function public.server_community_complete_purchase(text,text,uuid,uuid,integer,integer) from public;
grant execute on function public.server_community_complete_purchase(text,text,uuid,uuid,integer,integer) to anon, authenticated;

-- Atomically reserve a withdrawal amount; this only creates a request, never transfers money.
create or replace function public.request_community_withdrawal(p_amount_cents integer)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_earned bigint; v_reserved bigint; v_id uuid;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if p_amount_cents < 1000 then raise exception 'Minimum withdrawal request is $10'; end if;
  perform pg_advisory_xact_lock(hashtext(v_user::text));
  select coalesce(sum(creator_earnings_cents),0) into v_earned from public.community_sales
    where creator_id = v_user and status = 'paid';
  select coalesce(sum(amount_cents),0) into v_reserved from public.community_withdrawals
    where creator_id = v_user and status in ('requested','approved','paid');
  if p_amount_cents > v_earned - v_reserved then raise exception 'Insufficient available earnings'; end if;
  insert into public.community_withdrawals (creator_id, amount_cents)
    values (v_user, p_amount_cents) returning id into v_id;
  return v_id;
end
$$;
revoke all on function public.request_community_withdrawal(integer) from public, anon;
grant execute on function public.request_community_withdrawal(integer) to authenticated;

-- Public preview objects are deliberately separate from private source/reference footage.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('community-previews', 'community-previews', true, 26214400,
        array['image/jpeg','image/png','image/webp','video/mp4','video/webm'])
on conflict (id) do nothing;
create policy "Creators upload their own marketplace previews" on storage.objects for insert
  to authenticated with check (
    bucket_id = 'community-previews'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

grant select, insert, update on public.community_templates to authenticated;
grant select on public.community_templates to anon;
grant select, insert on public.community_template_dna to authenticated;
grant select on public.community_sales to authenticated;
grant select on public.community_withdrawals to authenticated;