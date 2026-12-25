-- "Try us out" orders: single services, priced per order. Keep what was picked.
alter table orders drop constraint if exists orders_category_check;
alter table orders add constraint orders_category_check check (category in ('long', 'short', 'trial'));
alter table orders add column if not exists items text
