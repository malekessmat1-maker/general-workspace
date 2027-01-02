-- "Apply for a free video": applications are emailed to contact@powerstudios.online and listed in Admin → Free videos.
create table if not exists free_video_applications (
  id text primary key,
  name text not null,
  email text not null,
  channel text,
  platform text,
  idea text not null,
  footage_link text,
  status text not null default 'new',
  created_at timestamptz not null default now()
);
create index if not exists free_video_created_idx on free_video_applications(created_at desc)
