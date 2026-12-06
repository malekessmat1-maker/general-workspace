-- Prices moved from Egyptian pounds to US dollars. Orders already in the database were in EGP; new orders are USD.
-- (The amount column keeps its old name, amount_egp: it holds the amount in the order's own currency.)
alter table orders add column if not exists currency text not null default 'EGP';
alter table orders alter column currency set default 'USD'
