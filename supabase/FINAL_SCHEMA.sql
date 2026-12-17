-- ============================================================
-- DoingPay — FINAL Supabase schema
-- Run once: Supabase Dashboard → SQL Editor → New query → Run
-- Project: Doingpay (mszyvlmvluwldskyupsy)
-- ============================================================
-- Security: RLS ON, no public policies.
-- Browser cannot read/write. Only Next.js API (secret key) can.
-- After this: cd web && npm run db:seed
-- ============================================================

create extension if not exists "pgcrypto";

-- ─── users ─────────────────────────────────────────────────
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique,
  password_hash text not null,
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
create index if not exists users_referred_idx on public.users (referred_by);
create index if not exists users_role_idx on public.users (role);

-- ─── deposits (USDT) ───────────────────────────────────────
create table if not exists public.deposits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  user_phone text not null,
  amount_usdt numeric(18, 6) not null check (amount_usdt > 0),
  network text not null check (network in ('TRC20', 'BEP20')),
  tx_hash text,
  proof_url text,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists deposits_user_idx on public.deposits (user_id);
create index if not exists deposits_status_idx on public.deposits (status);
create index if not exists deposits_created_idx on public.deposits (created_at desc);

-- ─── inr_deposits ──────────────────────────────────────────
create table if not exists public.inr_deposits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  user_phone text not null,
  amount_inr numeric(18, 2) not null check (amount_inr > 0),
  proof_url text,
  qr_url text,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists inr_deposits_user_idx on public.inr_deposits (user_id);
create index if not exists inr_deposits_status_idx on public.inr_deposits (status);
create index if not exists inr_deposits_created_idx on public.inr_deposits (created_at desc);

-- ─── sell_orders ───────────────────────────────────────────
create table if not exists public.sell_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  user_phone text not null,
  amount_usdt numeric(18, 6) not null check (amount_usdt > 0),
  amount_inr numeric(18, 2) not null,
  rate numeric(18, 4) not null,
  bank_snapshot jsonb,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists sell_orders_user_idx on public.sell_orders (user_id);
create index if not exists sell_orders_status_idx on public.sell_orders (status);
create index if not exists sell_orders_created_idx on public.sell_orders (created_at desc);

-- ─── support_messages ──────────────────────────────────────
create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  phone text not null,
  sender_type text not null check (sender_type in ('user', 'admin')),
  message text not null,
  created_at timestamptz not null default now()
);

create index if not exists support_phone_idx on public.support_messages (phone);
create index if not exists support_created_idx on public.support_messages (created_at desc);

-- ─── tasks ─────────────────────────────────────────────────
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  reward_usdt numeric(18, 6) not null default 0,
  status text not null default 'open' check (status in ('open', 'done')),
  created_at timestamptz not null default now()
);

-- ─── audits ────────────────────────────────────────────────
create table if not exists public.audits (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  actor_role text,
  action text not null,
  meta text,
  created_at timestamptz not null default now()
);

create index if not exists audits_created_idx on public.audits (created_at desc);

-- ─── platform_settings (single row) ────────────────────────
create table if not exists public.platform_settings (
  id int primary key default 1 check (id = 1),
  usdt_inr_rate numeric(18, 4) not null default 116,
  inr_order_ratio numeric(10, 4) not null default 1.02,
  team_commission_percent numeric(8, 2) not null default 8,
  min_inr_deposit numeric(18, 2) not null default 1000,
  min_usdt_deposit numeric(18, 6) not null default 10,
  min_sell_usdt numeric(18, 6) not null default 5,
  trc20_address text not null default '',
  bep20_address text not null default '',
  trc20_qr_url text not null default '',
  bep20_qr_url text not null default '',
  support_telegram text not null default '',
  support_whatsapp text not null default '',
  apk_url text not null default '',
  inr_preset_amounts jsonb not null default '[1000,2000,5000,10000,25000]'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.platform_settings (id)
values (1)
on conflict (id) do nothing;

-- ─── RLS lock (no anon/authenticated policies) ─────────────
alter table public.users enable row level security;
alter table public.deposits enable row level security;
alter table public.inr_deposits enable row level security;
alter table public.sell_orders enable row level security;
alter table public.support_messages enable row level security;
alter table public.tasks enable row level security;
alter table public.audits enable row level security;
alter table public.platform_settings enable row level security;

-- ─── GRANTs (required for API secret key) ──────────────────
grant usage on schema public to postgres, anon, authenticated, service_role;
grant all on all tables in schema public to postgres, service_role;
grant all on all sequences in schema public to postgres, service_role;
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

alter default privileges in schema public
  grant all on tables to postgres, service_role;
alter default privileges in schema public
  grant all on sequences to postgres, service_role;

-- Done. If tables already existed without grants, also run GRANTS.sql
-- Then:  cd web && npm run db:seed
