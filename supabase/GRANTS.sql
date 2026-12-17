-- ============================================================
-- DoingPay — REQUIRED on new Supabase projects (2026+)
-- ============================================================
-- Why: New Supabase projects do NOT auto-grant Data API access.
-- sb_secret_ keys map to Postgres role `service_role` and bypass
-- RLS, but they still need table GRANTs. Missing grants → 42501
-- "permission denied for table …"
--
-- Docs:
--   https://supabase.com/docs/guides/getting-started/api-keys
--   https://supabase.com/docs/guides/api/securing-your-api
--   https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically.md
--
-- How to run:
--   1. Supabase Dashboard → SQL Editor → New query
--   2. Paste this whole file → Run
--   3. Terminal:  cd web && npm run db:seed
-- ============================================================

grant usage on schema public to service_role;

grant select, insert, update, delete, truncate, references, trigger
  on all tables in schema public to service_role;

grant usage, select, update
  on all sequences in schema public to service_role;

grant execute
  on all routines in schema public to service_role;

-- Future tables/sequences created by postgres also get service_role
alter default privileges for role postgres in schema public
  grant select, insert, update, delete, truncate, references, trigger
  on tables to service_role;

alter default privileges for role postgres in schema public
  grant usage, select, update
  on sequences to service_role;

-- Backend-only: browser/anon must NOT touch tables
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

-- Keep RLS on (service_role bypasses policies; anon has no grants)
alter table public.users enable row level security;
alter table public.deposits enable row level security;
alter table public.inr_deposits enable row level security;
alter table public.sell_orders enable row level security;
alter table public.support_messages enable row level security;
alter table public.tasks enable row level security;
alter table public.audits enable row level security;
alter table public.platform_settings enable row level security;

-- Optional check (should show service_role with SELECT/INSERT/…):
-- select grantee, privilege_type
-- from information_schema.table_privileges
-- where table_schema = 'public' and table_name = 'users'
-- order by grantee, privilege_type;
