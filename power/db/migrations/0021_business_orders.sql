-- "For businesses" services can now be paid online (checkout at each option's starting price).
alter table orders drop constraint if exists orders_category_check;
alter table orders add constraint orders_category_check check (category in ('long', 'short', 'trial', 'business'))
