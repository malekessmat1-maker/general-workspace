-- Belt and braces: the database itself refuses to let one client code belong to two clients.
--   client_codes.lookup (primary key) and label are already unique; order_id is unique (0017);
--   projects.portal_code is unique (0004). Add: the full code and the portal it opens are unique too.
-- Each index is only created when existing data already satisfies it, so this can never block the site from starting.
do $$ begin if not exists (select 1 from client_codes where code_plain is not null group by code_plain having count(*) > 1) then execute 'create unique index if not exists client_codes_code_plain_idx on client_codes(code_plain) where code_plain is not null'; end if; end $$;
do $$ begin if not exists (select 1 from client_codes where project_id is not null group by project_id having count(*) > 1) then execute 'create unique index if not exists client_codes_project_idx on client_codes(project_id) where project_id is not null'; end if; end $$
