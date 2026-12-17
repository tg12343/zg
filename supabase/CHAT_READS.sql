-- Per-viewer last-read cursors for deposit + sell desk chats.
-- Run after DEPOSIT_CHAT.sql and SELL_ORDERS.sql (safe to re-run).

create table if not exists public.chat_reads (
  viewer_id uuid not null,
  scope text not null check (scope in ('deposit', 'sell')),
  thread_id uuid not null,
  last_read_at timestamptz not null default now(),
  primary key (viewer_id, scope, thread_id)
);

create index if not exists chat_reads_viewer_idx
  on public.chat_reads (viewer_id, scope, last_read_at desc);

alter table public.chat_reads enable row level security;

grant all on table public.chat_reads to postgres, service_role;
revoke all on table public.chat_reads from anon, authenticated;

comment on table public.chat_reads is
  'Unread cursors: viewer last opened a deposit or sell chat thread.';
