-- Prices are in Egyptian pounds now.
alter table orders rename column amount_usd to amount_egp;
