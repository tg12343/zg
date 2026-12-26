-- Store which payout method the member chose on a sell order.
-- Run after SELL_ORDERS.sql (safe to re-run).

alter table public.sell_orders
  add column if not exists payment_kind text;

comment on column public.sell_orders.payment_kind is
  'Member payout mode for this order: upi, gpay, phonepe, imps, neft, rtgs, cash_bank, erupee';
