#!/usr/bin/env bash
# Runs the billing ledger tests (tests/billing-db.test.ts) against a throwaway
# local PostgreSQL: creates a fresh database, loads stand-ins for the Supabase
# tables the migration uses (profiles, projects, private.server_secret), applies
# supabase/migrations/20261015120000_billing_ledger.sql, 20261019120000_claude_studio.sql, 20261019150000_claude_plans.sql and
# 20261019170000_claude_byok_caps_studio.sql, 20261019190000_claude_transcripts.sql, 20261020120000_stripe_billing.sql, 20261021120000_kashier_billing.sql,
# 20261022120000_claude_renders.sql, 20261023120000_claude_cost.sql, 20261027120000_epoch_switch.sql and
# 20261027180000_epoch_features.sql and 20261205120000_welcome_notice.sql,
# then runs the tests.
#
# Usage: scripts/billing-test-db.sh
#   PG_BIN   PostgreSQL binaries (default /usr/lib/postgresql/16/bin)
#   PG_DIR   data + socket directory (default /tmp/era-billing-pg)
#   PG_PORT  port (default 55432)
# Never point this at a real database.
set -euo pipefail
cd "$(dirname "$0")/.."
PG_BIN="${PG_BIN:-/usr/lib/postgresql/16/bin}"
PG_DIR="${PG_DIR:-/tmp/era-billing-pg}"
PG_PORT="${PG_PORT:-55432}"
AS=""
[ "$(id -u)" = "0" ] && AS="su postgres -c"
run() { if [ -n "$AS" ]; then su postgres -c "$*"; else bash -c "$*"; fi; }

if [ ! -d "$PG_DIR/data" ]; then
  mkdir -p "$PG_DIR"
  [ -n "$AS" ] && chown postgres:postgres "$PG_DIR"
  run "$PG_BIN/initdb -D $PG_DIR/data -A trust -U postgres >/dev/null"
fi
run "$PG_BIN/pg_ctl -D $PG_DIR/data status >/dev/null 2>&1 || $PG_BIN/pg_ctl -D $PG_DIR/data -o '-p $PG_PORT -k $PG_DIR -c max_connections=200' -l $PG_DIR/log -w start >/dev/null"

cat > "$PG_DIR/stub.sql" <<'SQL'
create role anon nologin;
create role authenticated nologin;
create schema private;
create table private.server_secret (id integer primary key default 1, token text not null);
insert into private.server_secret (id, token) values (1, 'test-token');
create table public.profiles (
  id uuid primary key, email text not null, full_name text, is_admin boolean not null default false,
  unlimited boolean not null default false, priority boolean not null default false, created_at timestamptz not null default now()
);
create table public.projects (
  id uuid primary key default gen_random_uuid(), ref text not null unique, user_id uuid not null references public.profiles(id),
  mode text not null default 'generate', title text not null default 't', prompt text not null default 'p', look_id text,
  aspect text not null default '9:16', duration_seconds integer not null default 30, brief jsonb, files jsonb not null default '[]'::jsonb,
  credits integer not null default 0, priority boolean not null default false, status text not null default 'queued', delivery_url text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz
);
SQL
cp supabase/migrations/20261015120000_billing_ledger.sql "$PG_DIR/billing.sql"
cp supabase/migrations/20261019120000_claude_studio.sql "$PG_DIR/claude.sql"
cp supabase/migrations/20261019150000_claude_plans.sql "$PG_DIR/claude_plans.sql"
cp supabase/migrations/20261019170000_claude_byok_caps_studio.sql "$PG_DIR/claude_byok.sql"
cp supabase/migrations/20261019190000_claude_transcripts.sql "$PG_DIR/claude_transcripts.sql"
cp supabase/migrations/20261020120000_stripe_billing.sql "$PG_DIR/stripe_billing.sql"
cp supabase/migrations/20261021120000_kashier_billing.sql "$PG_DIR/kashier_billing.sql"
cp supabase/migrations/20261022120000_claude_renders.sql "$PG_DIR/claude_renders.sql"
cp supabase/migrations/20261023120000_claude_cost.sql "$PG_DIR/claude_cost.sql"
cp supabase/migrations/20261027120000_epoch_switch.sql "$PG_DIR/epoch_switch.sql"
cp supabase/migrations/20261027180000_epoch_features.sql "$PG_DIR/epoch_features.sql"
cp supabase/migrations/20261205120000_welcome_notice.sql "$PG_DIR/welcome_notice.sql"
chmod 644 "$PG_DIR"/*.sql
PSQL="$PG_BIN/psql -h $PG_DIR -p $PG_PORT -U postgres -v ON_ERROR_STOP=1 -q"
run "$PSQL -c 'drop database if exists billing_test' -c 'drop role if exists anon' -c 'drop role if exists authenticated' -c 'create database billing_test'"
run "$PSQL -d billing_test -f $PG_DIR/stub.sql -f $PG_DIR/billing.sql -f $PG_DIR/claude.sql -f $PG_DIR/claude_plans.sql -f $PG_DIR/claude_byok.sql -f $PG_DIR/claude_transcripts.sql -f $PG_DIR/stripe_billing.sql -f $PG_DIR/kashier_billing.sql -f $PG_DIR/claude_renders.sql -f $PG_DIR/claude_cost.sql -f $PG_DIR/epoch_switch.sql -f $PG_DIR/epoch_features.sql -f $PG_DIR/welcome_notice.sql"

BILLING_TEST_DATABASE_URL="postgresql://postgres@/billing_test?host=$PG_DIR&port=$PG_PORT" \
  node --test --test-concurrency=1 --experimental-strip-types tests/billing-db.test.ts tests/billing-payments.test.ts tests/claude-db.test.ts tests/render-db.test.ts tests/stripe-billing.test.ts tests/kashier-billing.test.ts tests/claude-cost-db.test.ts tests/epoch-db.test.ts
