-- Agent P2P ads — agents may post multiple offers (multiple can be active).
-- Run in Supabase SQL Editor (safe to re-run).

create extension if not exists "pgcrypto";

create table if not exists public.agent_ads (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.agents (id) on delete cascade,
  title text not null,
  body text not null default '',
  price_inr_per_usdt numeric(18, 4),
  min_usdt numeric(18, 6) not null default 10 check (min_usdt > 0),
  max_usdt numeric(18, 6) not null default 5000 check (max_usdt > 0),
  available_usdt numeric(18, 6) not null default 0 check (available_usdt >= 0),
  payment_methods text not null default 'imps,upi',
  status text not null default 'paused'
    check (status in ('active', 'paused')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint agent_ads_min_max check (max_usdt >= min_usdt)
);

-- Existing projects: add available inventory column.
alter table public.agent_ads
  add column if not exists available_usdt numeric(18, 6) not null default 0;

-- Legacy one-active rule removed so merchants can run several offers.
drop index if exists public.agent_ads_one_active_per_agent;

create index if not exists agent_ads_status_idx
  on public.agent_ads (status, updated_at desc);

create index if not exists agent_ads_agent_idx
  on public.agent_ads (agent_id);

alter table public.agent_ads enable row level security;

grant all on table public.agent_ads to postgres, service_role;
revoke all on table public.agent_ads from anon, authenticated;

comment on table public.agent_ads is
  'P2P sell offers. Agents may publish multiple active ads.';
