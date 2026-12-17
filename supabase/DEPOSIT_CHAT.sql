-- Deposit desk chat (member ↔ super admin).
-- Run in Supabase SQL Editor after DEPOSITS.sql (safe to re-run).

create extension if not exists "pgcrypto";

create table if not exists public.deposit_messages (
  id uuid primary key default gen_random_uuid(),
  deposit_id uuid not null references public.deposits (id) on delete cascade,
  sender_role text not null check (sender_role in ('user', 'admin')),
  sender_id uuid not null,
  body text not null default '',
  attachment_url text,
  created_at timestamptz not null default now()
);

create index if not exists deposit_messages_deposit_idx
  on public.deposit_messages (deposit_id, created_at asc);

alter table public.deposit_messages enable row level security;

grant all on table public.deposit_messages to postgres, service_role;
revoke all on table public.deposit_messages from anon, authenticated;

comment on table public.deposit_messages is
  'Private desk chat for a USDT deposit. attachment_url may be a compressed data URL.';

do $$
begin
  alter publication supabase_realtime add table public.deposit_messages;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
