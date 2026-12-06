-- Prices end in .99 now, so order amounts need cents.
alter table orders alter column amount_usd type double precision using amount_usd::double precision;
