-- ============================================================
-- DoingPay — GRANTs for remaining tables (users + audits)
-- ============================================================

grant usage on schema public to service_role;

grant select, insert, update, delete, truncate, references, trigger
  on table public.users, public.audits, public.agents, public.admins to service_role;

grant usage, select, update
  on all sequences in schema public to service_role;

revoke all on table public.users, public.audits, public.agents, public.admins
  from anon, authenticated;

alter table public.users enable row level security;
alter table public.audits enable row level security;
alter table public.agents enable row level security;
alter table public.admins enable row level security;
