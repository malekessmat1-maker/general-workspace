alter table deliverables add column if not exists client_approved_at timestamptz;
alter table deliverables add column if not exists counted_in_quota boolean not null default false;
alter table assets add column if not exists part_size integer;
alter table assets add column if not exists part_count integer;
create index if not exists assets_status_idx on assets(status);
create index if not exists deliverables_stage_idx on deliverables(stage);
