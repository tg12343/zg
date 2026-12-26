-- Optional columns for profile photo + multi payment methods.
-- Run in Supabase SQL Editor when ready to sync beyond local store.

alter table public.users
  add column if not exists avatar_url text;

alter table public.users
  add column if not exists payment_methods jsonb default '[]'::jsonb;

comment on column public.users.avatar_url is
  'Compressed image data URL or public Storage URL';
comment on column public.users.payment_methods is
  'Array of receiving options: upi, erupee, cash_bank, imps, neft, rtgs, gpay, phonepe';
