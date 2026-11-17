-- Style test: what the client describes when they pick Custom (editing level, captions, motion graphics),
-- plus anything else they want us to know. Stored as JSON text: {"editing":"…","captions":"…","motion":"…","extra":"…"}.
alter table style_tests add column if not exists custom_notes text
