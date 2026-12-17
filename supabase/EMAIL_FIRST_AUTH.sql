-- Email-first register: phone + password filled later on profile.
-- Run in Supabase SQL Editor once.

alter table public.users
  alter column phone drop not null;

alter table public.users
  alter column password_hash drop not null;

-- Keep phone unique when present (Postgres allows multiple NULLs)
-- Email unique for login identity
create unique index if not exists users_email_lower_uidx
  on public.users (lower(email))
  where email is not null and length(trim(email)) > 0;
