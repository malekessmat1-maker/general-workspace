-- BOOSTER: the POWER team answers a revision request; the client sees the reply under their request.
alter table revisions add column if not exists response text;
alter table revisions add column if not exists responded_at timestamptz;
alter table revisions add column if not exists responder_id text references users(id) on delete set null
