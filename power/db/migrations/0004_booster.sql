-- BOOSTER: portal codes, style test, live progress nodes, progress updates, team notifications.

alter table orders alter column name drop not null;
alter table orders alter column email drop not null;
alter table orders alter column has_footage drop not null;

alter table projects add column if not exists portal_code text;
create unique index if not exists projects_portal_code_idx on projects(portal_code);
alter table projects add column if not exists progress_version integer not null default 0;

alter table deliverables add column if not exists auto_release boolean not null default false;

create table if not exists style_tests (
  project_id text primary key references projects(id) on delete cascade,
  captions text,
  motion_graphics text,
  animations boolean,
  reference_mode text,
  reference_links text,
  completed_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists progress_nodes (
  project_id text not null references projects(id) on delete cascade,
  node_key text not null,
  connected boolean not null default false,
  connected_at timestamptz,
  connected_by text references users(id) on delete set null,
  primary key (project_id, node_key)
);

create table if not exists progress_updates (
  id text primary key,
  project_id text not null references projects(id) on delete cascade,
  author_id text references users(id) on delete set null,
  message text not null,
  created_at timestamptz not null default now()
);
create index if not exists progress_updates_project_idx on progress_updates(project_id);

create table if not exists notifications (
  id text primary key,
  project_id text references projects(id) on delete cascade,
  kind text not null,
  message text not null,
  delivered_to text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_created_idx on notifications(created_at);
create unique index if not exists projects_order_idx on projects(order_id);
