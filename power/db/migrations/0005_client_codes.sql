-- Pre-issued client codes (handed out by POWER). Only a lookup prefix and a salted scrypt
-- hash of the secret part are stored; the full code is never kept until a client uses it.
create table if not exists client_codes (
  lookup text primary key,
  label text not null unique,
  secret_hash text not null,
  package_id text,
  project_id text references projects(id) on delete set null,
  assigned_at timestamptz,
  claimed_at timestamptz,
  created_at timestamptz not null default now()
);
