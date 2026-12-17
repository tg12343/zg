"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { BackLink } from "@/components/user/BackLink";
import { UserShell } from "@/components/user/UserShell";
import { cn } from "@/lib/cn";
import { formatInr, formatUsdt, formatWhen } from "@/lib/format";
import { useAppStore } from "@/lib/store";
import type { OrderStatus } from "@/lib/types";

const statusTone: Record<OrderStatus, string> = {
  pending: "bg-warning-soft text-warning",
  approved: "bg-success-soft text-success",
  completed: "bg-accent-soft text-accent",
  rejected: "bg-danger-soft text-danger",
};

function Status({ status }: { status: OrderStatus }) {
  return (
    <span
      className={cn(
        "rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em]",
        statusTone[status],
      )}
    >
      {status}
    </span>
  );
}

export default function OrderHistoryPage() {
  return (
    <RequireAuth roles={["user", "admin", "superadmin"]}>
      <OrderHistoryInner />
    </RequireAuth>
  );
}

function OrderHistoryInner() {
  const userId = useAppStore((s) => s.session?.userId);
  const allDeposits = useAppStore((s) => s.deposits);
  const allInr = useAppStore((s) => s.inrDeposits);
  const allSells = useAppStore((s) => s.sellOrders);
  const deposits = allDeposits.filter((row) => row.userId === userId);
  const inrDeposits = allInr.filter((row) => row.userId === userId);
  const sells = allSells.filter((row) => row.userId === userId);
  const empty = deposits.length + inrDeposits.length + sells.length === 0;

  return (
    <UserShell title="Orders">
      <BackLink href="/app/profile" label="Profile" />
      {empty ? (
        <div className="glass-card rounded-[22px] px-4 py-10 text-center">
          <p className="text-[14px] font-semibold text-ink">No orders yet</p>
          <p className="mt-1 text-[12px] text-ink-faint">Deposits and sells will show up here.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <section className="glass-card rounded-[22px] px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
              USDT deposits
            </p>
            {deposits.length === 0 ? (
              <p className="py-3 text-[13px] text-ink-soft">None yet.</p>
            ) : (
              <ul>
                {deposits.map((row) => (
                  <li key={row.id} className="flex items-start justify-between gap-3 border-b border-line py-3 last:border-0">
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold tabular-nums text-ink">
                        {formatUsdt(row.amountUsdt)}
                      </p>
                      <p className="text-[12px] text-ink-faint">
                        {row.network} · {formatWhen(row.createdAt)}
                      </p>
                      {row.txHash ? (
                        <p className="mt-0.5 truncate font-mono text-[11px] text-ink-faint">{row.txHash}</p>
                      ) : null}
                    </div>
                    <Status status={row.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="glass-card rounded-[22px] px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
              INR deposits
            </p>
            {inrDeposits.length === 0 ? (
              <p className="py-3 text-[13px] text-ink-soft">None yet.</p>
            ) : (
              <ul>
                {inrDeposits.map((row) => (
                  <li key={row.id} className="flex items-start justify-between gap-3 border-b border-line py-3 last:border-0">
                    <div>
                      <p className="text-[14px] font-semibold tabular-nums text-ink">
                        {formatInr(row.amountInr)}
                      </p>
                      <p className="text-[12px] text-ink-faint">{formatWhen(row.createdAt)}</p>
                    </div>
                    <Status status={row.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="glass-card rounded-[22px] px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
              Sell orders
            </p>
            {sells.length === 0 ? (
              <p className="py-3 text-[13px] text-ink-soft">None yet.</p>
            ) : (
              <ul>
                {sells.map((row) => (
                  <li key={row.id} className="flex items-start justify-between gap-3 border-b border-line py-3 last:border-0">
                    <div>
                      <p className="text-[14px] font-semibold tabular-nums text-ink">
                        {formatUsdt(row.amountUsdt)}
                      </p>
                      <p className="text-[12px] text-ink-faint">
                        {formatInr(row.amountInr)} · {formatWhen(row.createdAt)}
                      </p>
                    </div>
                    <Status status={row.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </UserShell>
  );
}
