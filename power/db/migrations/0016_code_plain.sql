-- Client codes readable by admins without typing the access code each time: filled in the first time an admin
-- signs in (or unlocks the sheet) with the admin access code. Only admins and PMs can see them (Admin → Client codes).
alter table client_codes add column if not exists code_plain text
