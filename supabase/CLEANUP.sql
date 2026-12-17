-- ============================================================
-- DoingPay — wipe junk + drop unused tables (auth-only for now)
-- Run in Supabase SQL Editor once.
-- Keep: users, audits
-- Drop: deposits, inr_deposits, sell_orders, support_messages, tasks, platform_settings
-- ============================================================

drop table if exists public.deposits cascade;
drop table if exists public.inr_deposits cascade;
drop table if exists public.sell_orders cascade;
drop table if exists public.support_messages cascade;
drop table if exists public.tasks cascade;
drop table if exists public.platform_settings cascade;

-- Clear remaining auth tables
truncate table public.audits restart identity cascade;
truncate table public.users restart identity cascade;

-- Email-first: phone/password set later on profile
alter table public.users alter column phone drop not null;
alter table public.users alter column password_hash drop not null;

create unique index if not exists users_email_lower_uidx
  on public.users (lower(email))
  where email is not null and length(trim(email)) > 0;

grant usage on schema public to service_role;
grant select, insert, update, delete, truncate, references, trigger
  on table public.users, public.audits to service_role;
revoke all on table public.users, public.audits from anon, authenticated;

alter table public.users enable row level security;
alter table public.audits enable row level security;
