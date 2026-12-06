-- Small key/value settings the admin can change from the site (e.g. the ntfy topic for phone alerts),
-- so they work without editing Cloudflare variables.
create table if not exists app_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
)
