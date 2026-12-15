-- Online purchases take the next free code from the code sheet (P001, P002, …); when none are left a new code
-- is generated (P101, …). order_id ties a code to the purchase that claimed it, so a payment confirmed twice
-- (webhook + redirect) still gets one code.
alter table client_codes add column if not exists order_id text;
create unique index if not exists client_codes_order_idx on client_codes(order_id)
