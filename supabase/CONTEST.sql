-- Weekly contest copy, edited from the admin Setup page.
-- Run in the Supabase SQL Editor. Safe to re-run.

alter table public.platform_settings
  add column if not exists contest_active boolean not null default true;

alter table public.platform_settings
  add column if not exists contest_prize_usdt numeric(18, 6) not null default 1000;

alter table public.platform_settings
  add column if not exists contest_title text not null default 'Weekly contest';

alter table public.platform_settings
  add column if not exists contest_headline text not null default 'Highest USDT trade wins 1,000 USDT bonus';

alter table public.platform_settings
  add column if not exists contest_body text not null default 'Desk promo for this week.';

alter table public.platform_settings
  add column if not exists contest_popup_title text not null default 'Highest USDT trade. 1,000 USDT bonus.';

alter table public.platform_settings
  add column if not exists contest_popup_body text not null default 'Complete P2P sells this week. The desk names the winner after close.';

alter table public.platform_settings
  add column if not exists contest_rules text not null default E'The contest week runs Monday 00:00 to Sunday 23:59 India time.\nCompleted P2P sells this week count toward the desk contest.\nThe week’s highest USDT trader wins the posted bonus.\nThe desk announces and credits the bonus after the week closes.';
