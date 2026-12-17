-- USDT deposit orders — user submits, super admin approves.
-- Run in Supabase SQL Editor (safe to re-run).

create extension if not exists "pgcrypto";

create table if not exists public.deposits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  user_phone text not null default '',
  agent_id uuid,
  amount_usdt numeric(18, 6) not null check (amount_usdt > 0),
  network text not null check (network in ('TRC20', 'BEP20')),
  tx_hash text not null,
  proof_url text,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'completed')),
  reviewed_by uuid,
  reviewed_at timestamptz,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists deposits_network_tx_uidx
  on public.deposits (network, lower(tx_hash));

create index if not exists deposits_user_idx on public.deposits (user_id, created_at desc);
create index if not exists deposits_agent_status_idx
  on public.deposits (agent_id, status, created_at desc);
create index if not exists deposits_status_idx
  on public.deposits (status, created_at desc);

alter table public.deposits enable row level security;

grant all on table public.deposits to postgres, service_role;
revoke all on table public.deposits from anon, authenticated;

comment on table public.deposits is
  'USDT deposit requests. proof_url may be a compressed data URL or Storage URL.';
