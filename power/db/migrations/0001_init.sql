-- POWER core schema. Runs on PostgreSQL 14+ (production) and PGlite (local dev).

create table if not exists users (
  id text primary key,
  email text not null unique,
  name text not null,
  password_hash text not null,
  role text not null check (role in ('admin', 'pm', 'editor', 'client')),
  created_at timestamptz not null default now()
);

create table if not exists orders (
  id text primary key,
  user_id text references users(id) on delete set null,
  package_id text not null,
  package_name text not null,
  category text not null check (category in ('long', 'short')),
  amount_usd integer not null check (amount_usd > 0),
  videos_included integer not null,
  name text not null,
  email text not null,
  brand text,
  platform text,
  content_type text,
  has_footage boolean not null,
  style_notes text,
  reference_links text,
  requirements text,
  script_topic text,
  script_audience text,
  script_goals text,
  -- pending | demo_paid | paid | failed
  payment_status text not null default 'pending',
  payment_provider text,
  payment_reference text,
  payment_mode text not null default 'demo',
  -- none | sent | demo_signed | signed | declined
  agreement_status text not null default 'none',
  agreement_provider text,
  agreement_reference text,
  agreement_signer_name text,
  agreement_signed_at timestamptz,
  agreement_document text,
  onboarding_token text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists orders_user_idx on orders(user_id);

create table if not exists projects (
  id text primary key,
  order_id text not null references orders(id) on delete cascade,
  client_id text not null references users(id) on delete cascade,
  title text not null,
  brief text,
  notes text,
  videos_total integer not null,
  videos_used integer not null default 0,
  assigned_editor_id text references users(id) on delete set null,
  publishing_status text not null default 'not_applicable',
  created_at timestamptz not null default now()
);
create index if not exists projects_client_idx on projects(client_id);

create table if not exists assets (
  id text primary key,
  project_id text not null references projects(id) on delete cascade,
  uploaded_by text not null references users(id),
  -- footage | reference | deliverable | link
  kind text not null,
  filename text not null,
  mime text,
  size_bytes bigint,
  storage_key text,
  url text,
  folder text not null default 'General',
  -- uploading | ready | failed
  status text not null default 'uploading',
  upload_id text,
  created_at timestamptz not null default now()
);
create index if not exists assets_project_idx on assets(project_id);

create table if not exists deliverables (
  id text primary key,
  project_id text not null references projects(id) on delete cascade,
  title text not null,
  asset_id text references assets(id) on delete set null,
  stage text not null default 'upload_received',
  released boolean not null default false,
  simulated boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists deliverables_project_idx on deliverables(project_id);

create table if not exists revisions (
  id text primary key,
  deliverable_id text not null references deliverables(id) on delete cascade,
  author_id text not null references users(id),
  timecode_seconds real,
  body text not null,
  status text not null default 'open',
  created_at timestamptz not null default now()
);

create table if not exists pipeline_events (
  id text primary key,
  project_id text not null references projects(id) on delete cascade,
  deliverable_id text references deliverables(id) on delete cascade,
  stage text not null,
  message text not null,
  actor text not null,
  simulated boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists pipeline_project_idx on pipeline_events(project_id);

create table if not exists support_requests (
  id text primary key,
  project_id text references projects(id) on delete cascade,
  user_id text references users(id) on delete cascade,
  subject text not null,
  body text not null,
  status text not null default 'open',
  created_at timestamptz not null default now()
);

create table if not exists contact_messages (
  id text primary key,
  name text not null,
  email text not null,
  company text,
  interest text,
  message text not null,
  created_at timestamptz not null default now()
);
