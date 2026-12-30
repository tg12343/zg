-- Optional sell-desk trade count shown on member ads.
-- Null keeps the live count of that agent's sell orders.
-- Run in Supabase SQL Editor (safe to re-run).

alter table public.agents
  add column if not exists display_order_count integer
  check (display_order_count is null or display_order_count >= 0);
