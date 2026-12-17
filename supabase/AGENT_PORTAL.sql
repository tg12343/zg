-- ============================================================
-- ZingPay — staff tables (agents + admins) SEPARATE from users
-- Run in Supabase SQL Editor (after schema.sql / GRANTS.sql)
--
-- users  → end customers only
-- agents → desk logins (username + password)
-- admins → super admin logins (username + password)
-- ============================================================

create extension if not exists "pgcrypto";

-- ─── Agents (desk) ───────────────────────────────────────────
create table if not exists public.agents (
  id uuid primary key default gen_random_uuid(),
  username text not null,
  password_hash text not null,
  name text not null default '',
  invite_code text not null unique,
  status text not null default 'active'
    check (status in ('active', 'locked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists agents_username_unique
  on public.agents (lower(username));

-- ─── Admins (super) ──────────────────────────────────────────
create table if not exists public.admins (
  id uuid primary key default gen_random_uuid(),
  username text not null,
  password_hash text not null,
  name text not null default '',
  status text not null default 'active'
    check (status in ('active', 'locked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists admins_username_unique
  on public.admins (lower(username));

-- ─── Users: ownership → agents (not staff in users) ──────────
alter table public.users
  add column if not exists agent_id uuid;

-- Drop old FK to users if present, then point at agents
do $$
begin
  if exists (
    select 1 from information_schema.table_constraints
    where table_schema = 'public'
      and table_name = 'users'
      and constraint_name = 'users_agent_id_fkey'
  ) then
    alter table public.users drop constraint users_agent_id_fkey;
  end if;
end $$;

alter table public.users
  drop constraint if exists users_agent_id_fkey;

alter table public.users
  add constraint users_agent_id_fkey
  foreign key (agent_id) references public.agents(id)
  on delete set null;

create index if not exists users_agent_id_idx on public.users (agent_id);

-- Optional: drop staff-only username on users (safe if never used)
alter table public.users drop column if exists username;

-- Tighten role check to customers only (after migrating legacy staff rows)
do $$
begin
  -- Move legacy agent/admin rows out of users → agents
  insert into public.agents (id, username, password_hash, name, invite_code, status, created_at, updated_at)
  select
    u.id,
    coalesce(nullif(lower(trim(u.phone)), ''), 'agent_' || substr(u.id::text, 1, 8)),
    coalesce(u.password_hash, 'ChangeMe@123'),
    coalesce(nullif(u.name, ''), 'Agent'),
    coalesce(nullif(u.invite_code, ''), 'AG' || upper(substr(replace(u.id::text, '-', ''), 1, 8))),
    case when u.status = 'locked' then 'locked' else 'active' end,
    u.created_at,
    u.updated_at
  from public.users u
  where u.role in ('agent', 'admin')
  on conflict (id) do nothing;

  -- Move legacy superadmin rows → admins
  insert into public.admins (id, username, password_hash, name, status, created_at, updated_at)
  select
    u.id,
    coalesce(nullif(lower(trim(u.phone)), ''), 'admin_' || substr(u.id::text, 1, 8)),
    coalesce(u.password_hash, 'ChangeMe@123'),
    coalesce(nullif(u.name, ''), 'Super Admin'),
    case when u.status = 'locked' then 'locked' else 'active' end,
    u.created_at,
    u.updated_at
  from public.users u
  where u.role = 'superadmin'
  on conflict (id) do nothing;

  delete from public.users where role in ('agent', 'admin', 'superadmin');
exception
  when others then
    raise notice 'Legacy migrate skipped: %', sqlerrm;
end $$;

-- Recreate users.role check as user-only (drop old check first)
do $$
begin
  alter table public.users drop constraint if exists users_role_check;
  alter table public.users
    add constraint users_role_check check (role = 'user');
  alter table public.users alter column role set default 'user';
exception
  when check_violation then
    raise notice 'users.role still has non-user rows — clean them then re-run role check';
  when others then
    raise notice 'users.role check: %', sqlerrm;
end $$;

-- ─── RLS + grants ────────────────────────────────────────────
alter table public.agents enable row level security;
alter table public.admins enable row level security;

grant select, insert, update, delete, truncate, references, trigger
  on table public.agents, public.admins to service_role;

revoke all on table public.agents, public.admins from anon, authenticated;

-- ─── Seed logins (bcrypt hashes — change passwords later) ────
-- admin / Admin@123 · agent01|agent02 / Agent@123

insert into public.admins (id, username, password_hash, name, status)
values (
  'a0000000-0000-4000-8000-000000000001',
  'admin',
  '$2b$10$hUpEZhCOxwDa7yYvqAuJO.nMC5v99KomtR7BimoSKEzj0zn0zUWn.',
  'Main Admin',
  'active'
)
on conflict (id) do update set
  username = excluded.username,
  password_hash = excluded.password_hash,
  name = excluded.name,
  status = 'active',
  updated_at = now();

insert into public.agents (id, username, password_hash, name, invite_code, status)
values
  (
    'a0000000-0000-4000-8000-000000000011',
    'agent01',
    '$2b$10$qgrYYdrGLhtfTJubPBn1BeWc5lnBkdoTB/tbf2Bzy.51i482ZkzXW',
    'Agent One',
    'AG01DESK1',
    'active'
  ),
  (
    'a0000000-0000-4000-8000-000000000012',
    'agent02',
    '$2b$10$qgrYYdrGLhtfTJubPBn1BeWc5lnBkdoTB/tbf2Bzy.51i482ZkzXW',
    'Agent Two',
    'AG02DESK2',
    'active'
  )
on conflict (id) do update set
  username = excluded.username,
  password_hash = excluded.password_hash,
  name = excluded.name,
  invite_code = excluded.invite_code,
  status = 'active',
  updated_at = now();

comment on table public.agents is 'Desk agents — username/password; not in users';
comment on table public.admins is 'Super admins — username/password; not in users';
comment on column public.users.agent_id is 'Owning agent (public.agents.id)';
