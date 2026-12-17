-- P2P sell orders + private chat (user ↔ assigned agent only).
-- Run in Supabase SQL Editor after AGENT_ADS.sql (safe to re-run).

create extension if not exists "pgcrypto";

create table if not exists public.sell_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  agent_id uuid not null references public.agents (id) on delete restrict,
  ad_id uuid references public.agent_ads (id) on delete set null,
  amount_usdt numeric(18, 6) not null check (amount_usdt > 0),
  rate numeric(18, 4) not null check (rate > 0),
  amount_inr numeric(18, 2) not null check (amount_inr > 0),
  status text not null default 'open'
    check (status in ('open', 'paid', 'completed', 'cancelled', 'disputed')),
  bank_holder text not null default '',
  bank_account text not null default '',
  bank_ifsc text not null default '',
  bank_name text not null default '',
  bank_upi text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists sell_orders_user_idx
  on public.sell_orders (user_id, created_at desc);

create index if not exists sell_orders_agent_idx
  on public.sell_orders (agent_id, status, created_at desc);

create index if not exists sell_orders_status_idx
  on public.sell_orders (status, created_at desc);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.sell_orders (id) on delete cascade,
  sender_role text not null check (sender_role in ('user', 'agent')),
  sender_id uuid not null,
  body text not null default '',
  attachment_url text,
  created_at timestamptz not null default now()
);

create index if not exists chat_messages_order_idx
  on public.chat_messages (order_id, created_at asc);

alter table public.sell_orders enable row level security;
alter table public.chat_messages enable row level security;

grant all on table public.sell_orders to postgres, service_role;
grant all on table public.chat_messages to postgres, service_role;
revoke all on table public.sell_orders from anon, authenticated;
revoke all on table public.chat_messages from anon, authenticated;

comment on table public.sell_orders is
  'P2P sell: bound to one agent from an ad. Chat is scoped to order participants.';
comment on table public.chat_messages is
  'Private messages for a sell order. attachment_url may be a compressed data URL.';

-- Realtime for chat / order status (SSE from API uses service-role channel).
-- Safe to re-run; ignore "already member of publication" errors.
do $$
begin
  alter publication supabase_realtime add table public.chat_messages;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.sell_orders;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
