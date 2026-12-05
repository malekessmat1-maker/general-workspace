-- Welcome email after a customer's first plan payment (src/lib/billing/notices.ts planWelcome).
--
-- Adds 'welcome' to the customer notification kinds, so the welcome is claimed and sent once per
-- subscription like the other billing emails. Safe to apply before or after the code ships: until it
-- is applied the welcome claim is refused, the error is logged, and payments are applied as before.

alter table billing.notifications drop constraint if exists notifications_kind_check;
alter table billing.notifications add constraint notifications_kind_check
  check (kind in ('welcome', 'renewal_reminder', 'payment_failed', 'payment_method_needed', 'plan_cancelled'));
