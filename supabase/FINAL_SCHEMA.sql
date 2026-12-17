-- ============================================================
-- DoingPay — minimal schema (auth only for now)
-- Run once: Supabase Dashboard → SQL Editor → Run
-- Feature tables (deposits, sell, …) add later when needed.
-- ============================================================

create extension if not exists "pgcrypto";

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  phone text unique,
  password_hash text,
  name text not null default '',
  email text,
  role text not null default 'user'
    check (role in ('user', 'admin', 'superadmin')),
  invite_code text not null unique,
  referred_by text,
  balance_usdt numeric(18, 6) not null default 0,
  balance_inr numeric(18, 2) not null default 0,
  status text not null default 'active'
    check (status in ('active', 'locked')),
  mpin_hash text,
  bank jsonb,
  withdrawal_limit_usdt numeric(18, 6) default 500,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists users_phone_idx on public.users (phone);
create index if not exists users_invite_idx on public.users (invite_code);
create index if not exists users_role_idx on public.users (role);
create unique index if not exists users_email_lower_uidx
  on public.users (lower(email))
  where email is not null and length(trim(email)) > 0;

create table if not exists public.audits (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  actor_role text,
  action text not null,
  meta text,
  created_at timestamptz not null default now()
);

create index if not exists audits_created_idx on public.audits (created_at desc);

alter table public.users enable row level security;
alter table public.audits enable row level security;

grant usage on schema public to postgres, anon, authenticated, service_role;
grant all on all tables in schema public to postgres, service_role;
grant all on all sequences in schema public to postgres, service_role;
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

alter default privileges in schema public
  grant all on tables to postgres, service_role;
alter default privileges in schema public
  grant all on sequences to postgres, service_role;
