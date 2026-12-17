-- Singleton platform settings (USDT/INR rate, deposit mins, wallets).
-- Run in Supabase SQL Editor (safe to re-run).

create table if not exists public.platform_settings (
  id integer primary key default 1 check (id = 1),
  usdt_inr_rate numeric(18, 4) not null default 90,
  min_usdt_deposit numeric(18, 6) not null default 20,
  min_inr_deposit numeric(18, 2) not null default 500,
  min_sell_usdt numeric(18, 6) not null default 10,
  team_commission_percent numeric(8, 2) not null default 3,
  inr_order_ratio numeric(18, 6) not null default 1,
  trc20_address text not null default '',
  bep20_address text not null default '',
  trc20_qr_url text not null default '',
  bep20_qr_url text not null default '',
  support_telegram text not null default '',
  support_whatsapp text not null default '',
  apk_url text not null default '',
  updated_at timestamptz not null default now(),
  updated_by uuid
);

alter table public.platform_settings enable row level security;
grant all on table public.platform_settings to postgres, service_role;
revoke all on table public.platform_settings from anon, authenticated;

insert into public.platform_settings (id, usdt_inr_rate, min_usdt_deposit, team_commission_percent)
values (1, 90, 20, 3)
on conflict (id) do nothing;

-- Ensure live row uses 3% team commission (idempotent).
update public.platform_settings
set team_commission_percent = 3,
    updated_at = now()
where id = 1
  and (team_commission_percent is distinct from 3);

alter table public.platform_settings
  alter column team_commission_percent set default 3;
