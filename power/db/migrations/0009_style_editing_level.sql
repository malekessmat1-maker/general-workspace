-- Style test: which editing level (light / medium / complex / custom) the client picked.
alter table style_tests add column if not exists editing_level text
