-- No free tier: new accounts start with 0 studio credits. APPLIED 2026-10-19 (owner approved).
-- Existing balances are unchanged. The signup trigger no longer writes a bonus row when the
-- setting is 0 (or missing), so new accounts have an empty ledger instead of a "+0" entry.

update private.settings set value = to_jsonb(0) where key = 'free_signup_credits';

create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_admin boolean := new.email_confirmed_at is not null
    and exists (select 1 from private.admin_emails a where lower(a.email) = lower(new.email));
  v_bonus integer := coalesce((select (value)::int from private.settings where key = 'free_signup_credits'), 0);
begin
  insert into public.profiles (id, email, full_name, is_admin, unlimited)
  values (new.id, new.email, left(new.raw_user_meta_data ->> 'full_name', 120), v_admin, v_admin);
  if v_bonus > 0 then
    insert into public.credit_ledger (user_id, delta, reason, ref, note)
    values (new.id, v_bonus, 'signup_bonus', new.id::text, 'Signup credits');
  end if;
  return new;
end $$;
