"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { LoadMore, usePagedList } from "@/components/ui/LoadMore";
import { BackLink } from "@/components/user/BackLink";
import { UserShell } from "@/components/user/UserShell";
import { apiGet } from "@/lib/api/client";
import { cn } from "@/lib/cn";
import { formatInr, formatUsdtAmount, formatWhen } from "@/lib/format";
import { portalHref } from "@/lib/portals";
import type { Deposit } from "@/lib/types";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type SellOrder = {
  id: string;
  amountUsdt: number;
  amountInr: number;
  status: string;
  agentName?: string;
  createdAt: string;
};

const tone: Record<string, string> = {
  pending: "bg-warning-soft text-warning",
  open: "bg-warning-soft text-warning",
  paid: "bg-accent-soft text-accent",
  approved: "bg-success-soft text-success",
  completed: "bg-success-soft text-success",
  cancelled: "bg-black/[0.05] text-ink-soft",
  disputed: "bg-danger-soft text-danger",
  rejected: "bg-danger-soft text-danger",
};

function statusLabel(status: string) {
  if (status === "completed") return "Filled";
  if (status === "approved") return "Credited";
  return status;
}

function Status({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em]",
        tone[status] ?? "bg-black/[0.05] text-ink-soft",
      )}
    >
      {statusLabel(status)}
    </span>
  );
}

export default function OrderHistoryPage() {
  return (
    <RequireAuth roles={["user"]}>
      <OrderHistoryInner />
    </RequireAuth>
  );
}

function OrderHistoryInner() {
  const [deposits, setDeposits] = useState<Deposit[]>([]);
  const [sells, setSells] = useState<SellOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError("");
      const [depRes, sellRes] = await Promise.all([
        apiGet<{ deposits: Deposit[] }>("/api/deposits"),
        apiGet<{ orders: SellOrder[] }>("/api/sell-orders"),
      ]);
      if (cancelled) return;
      const errors: string[] = [];
      if (depRes.ok) setDeposits(depRes.data.deposits);
      else errors.push(depRes.error);
      if (sellRes.ok) setSells(sellRes.data.orders);
      else errors.push(sellRes.error);
      setError(errors[0] || "");
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const empty = deposits.length === 0 && sells.length === 0;

  const combined = useMemo(() => {
    const rows: {
      id: string;
      title: string;
      soldLabel: string;
      amountUsdt: number;
      amountInr: number | null;
      status: string;
      when: string;
      href: string;
    }[] = [];
    for (const d of deposits) {
      rows.push({
        id: `d-${d.id}`,
        title: "Deposit",
        soldLabel: "Added",
        amountUsdt: d.amountUsdt,
        amountInr: null,
        status: d.status,
        when: d.createdAt,
        href: portalHref("app", `/deposit/${d.id}`),
      });
    }
    for (const s of sells) {
      rows.push({
        id: `s-${s.id}`,
        title: s.agentName || "Sell",
        soldLabel: "Sold",
        amountUsdt: s.amountUsdt,
        amountInr: Number.isFinite(s.amountInr) ? s.amountInr : null,
        status: s.status,
        when: s.createdAt,
        href: portalHref("app", `/sell/${s.id}`),
      });
    }
    rows.sort((a, b) => (a.when < b.when ? 1 : -1));
    return rows;
  }, [deposits, sells]);

  const page = usePagedList(combined, 20);

  return (
    <UserShell title="History">
      <BackLink href={portalHref("app", "/profile")} label="Profile" />
      {error ? (
        <p className="mb-3 rounded-xl bg-danger-soft px-3 py-2 text-[12px] font-medium text-danger">
          {error}
        </p>
      ) : null}
      {loading ? (
        <p className="text-[13px] text-ink-soft">Loading history…</p>
      ) : empty ? (
        <div className="rounded-[14px] border border-dashed border-line bg-bg-elevated px-4 py-10 text-center">
          <p className="text-[14px] font-semibold text-ink">No orders yet</p>
          <p className="mt-1 text-[12px] text-ink-faint">
            Filled sells show USDT sold and INR received.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="overflow-hidden rounded-[14px] border border-line bg-bg-elevated">
            <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)_minmax(0,0.9fr)] gap-2 border-b border-line px-3.5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-faint">
              <span>Order</span>
              <span className="text-right">Sold</span>
              <span className="text-right">Received</span>
            </div>
            <ul>
              {page.visible.map((row, index) => (
                <li
                  key={row.id}
                  className={index > 0 ? "border-t border-line" : undefined}
                >
                  <Link
                    href={row.href}
                    className="ios-press grid min-h-11 grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)_minmax(0,0.9fr)] items-center gap-2 px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-ink">
                        {row.title}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-ink-faint">
                        {formatWhen(row.when)}
                      </p>
                      <div className="mt-1.5">
                        <Status status={row.status} />
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-display text-[14px] font-semibold tabular-nums text-ink">
                        {formatUsdtAmount(row.amountUsdt)}
                      </p>
                      <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-ink-faint">
                        USDT
                      </p>
                    </div>
                    <div className="text-right">
                      {row.amountInr != null ? (
                        <p
                          className={cn(
                            "font-display text-[14px] font-semibold tabular-nums",
                            row.status === "completed"
                              ? "text-accent"
                              : "text-ink",
                          )}
                        >
                          {formatInr(row.amountInr)}
                        </p>
                      ) : (
                        <p className="font-display text-[14px] font-semibold text-ink-faint">
                          —
                        </p>
                      )}
                      <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-ink-faint">
                        {row.amountInr != null ? "INR" : "—"}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <LoadMore
            shown={page.shown}
            total={page.total}
            onMore={page.loadMore}
          />
        </div>
      )}
    </UserShell>
  );
}
