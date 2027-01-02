-- Track exactly which client code went to which customer, for which plan and order (Admin → Emails → Client codes sent).
alter table email_log add column if not exists portal_code text;
alter table email_log add column if not exists package_id text;
alter table email_log add column if not exists project_id text;
alter table email_log add column if not exists body_text text
