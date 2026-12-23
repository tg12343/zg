-- User-to-user referral earnings. Safe to re-run.
-- Agents have no referral program.

create extension if not exists "pgcrypto";

create table if not exists public.referral_earnings (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.users (id) on delete cascade,
  referee_id uuid not null references public.users (id) on delete cascade,
  deposit_id uuid not null unique references public.deposits (id) on delete cascade,
  deposit_usdt numeric(18, 6) not null check (deposit_usdt > 0),
  commission_percent numeric(8, 2) not null,
  commission_usdt numeric(18, 6) not null check (commission_usdt >= 0),
  created_at timestamptz not null default now()
);

create index if not exists referral_earnings_referrer_idx
  on public.referral_earnings (referrer_id, created_at desc);

create index if not exists referral_earnings_referee_idx
  on public.referral_earnings (referee_id, created_at desc);

create index if not exists users_referred_by_idx
  on public.users (referred_by);

alter table public.referral_earnings enable row level security;

grant all on table public.referral_earnings to postgres, service_role;
revoke all on table public.referral_earnings from anon, authenticated;

comment on table public.referral_earnings is
  'Commission credited to a user when a referred member deposit is approved.';
