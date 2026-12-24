-- Agents have no invite codes. Member invite codes stay on public.users.
-- Run in Supabase SQL Editor after the backend that no longer reads agents.invite_code is live.

alter table public.agents drop column if exists invite_code;

comment on column public.users.invite_code is
  'Member invite code used to onboard new users and earn team commission';
