-- BOOSTER messages from the team can carry a link (a video preview, a Drive folder, a reference).
alter table progress_updates add column if not exists link text
