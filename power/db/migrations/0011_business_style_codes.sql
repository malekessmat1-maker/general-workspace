-- Business applications (the /business page): what they picked and the price range they saw.
create table if not exists business_applications (
  id text primary key,
  name text not null,
  company text,
  email text not null,
  phone text,
  services text not null,
  details text,
  estimate_min double precision,
  estimate_max double precision,
  status text not null default 'new',
  created_at timestamptz not null default now()
);

-- Style test: sound effects (yes/no) and brand visuals (logos, brand images) stored in the database,
-- so they work whether or not file storage (R2) is configured.
alter table style_tests add column if not exists sfx boolean;

create table if not exists style_test_images (
  id text primary key,
  project_id text not null references projects(id) on delete cascade,
  kind text not null default 'brand',
  filename text not null,
  mime text not null,
  size_bytes integer not null,
  data bytea not null,
  created_at timestamptz not null default now()
);
create index if not exists style_test_images_project on style_test_images (project_id, kind);

-- Revisions: the part of the video the client means, in their own words (e.g. "0:45 - 1:10").
alter table revisions add column if not exists timeframe text;

-- Client codes: the code itself, encrypted with a key derived from the admin access code, so admins can
-- reveal a code after typing that access code. The first code sheet (labels C001-C200) is replaced by a new
-- sheet; its codes that were never activated or used are removed. Activated or used ones keep working.
alter table client_codes add column if not exists code_cipher text;
delete from client_codes where project_id is null and package_id is null and claimed_at is null and code_cipher is null
