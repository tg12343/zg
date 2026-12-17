"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { LoadMore, usePagedList } from "@/components/ui/LoadMore";
import { BackLink } from "@/components/user/BackLink";
import { UserShell } from "@/components/user/UserShell";
import { apiGet } from "@/lib/api/client";
import { cn } from "@/lib/cn";
import { formatUsdt, formatWhen } from "@/lib/format";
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

function Status({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em]",
        tone[status] ?? "bg-black/[0.05] text-ink-soft",
      )}
    >
      {status}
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
      kind: "Deposit" | "Sell";
      amountUsdt: number;
      status: string;
      when: string;
      href: string;
      detail: string;
    }[] = [];
    for (const d of deposits) {
      rows.push({
        id: `d-${d.id}`,
        kind: "Deposit",
        amountUsdt: d.amountUsdt,
        status: d.status,
        when: d.createdAt,
        href: portalHref("app", `/deposit/${d.id}`),
        detail: `${d.network}${d.txHash ? ` · ${d.txHash.slice(0, 10)}…` : ""}`,
      });
    }
    for (const s of sells) {
      rows.push({
        id: `s-${s.id}`,
        kind: "Sell",
        amountUsdt: s.amountUsdt,
        status: s.status,
        when: s.createdAt,
        href: portalHref("app", `/sell/${s.id}`),
        detail: s.agentName || "Agent",
      });
    }
    rows.sort((a, b) => (a.when < b.when ? 1 : -1));
    return rows;
  }, [deposits, sells]);

  const page = usePagedList(combined, 20);

  return (
    <UserShell title="Orders">
      <BackLink href={portalHref("app", "/profile")} label="Profile" />
      {error ? (
        <p className="mb-3 rounded-xl bg-danger-soft px-3 py-2 text-[12px] font-medium text-danger">
          {error}
        </p>
      ) : null}
      {loading ? (
        <p className="text-[13px] text-ink-soft">Loading orders…</p>
      ) : empty ? (
        <div className="rounded-[14px] border border-dashed border-line bg-bg-elevated px-4 py-10 text-center">
          <p className="text-[14px] font-semibold text-ink">No orders yet</p>
          <p className="mt-1 text-[12px] text-ink-faint">
            Deposits and P2P sells show here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="rounded-[14px] border border-line bg-bg-elevated px-3.5">
            <ul>
              {page.visible.map((row, index) => (
                <li
                  key={row.id}
                  className={index > 0 ? "border-t border-line py-3" : "py-3"}
                >
                  <Link
                    href={row.href}
                    className="flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-ink">
                        {row.kind}
                      </p>
                      <p className="text-[11px] text-ink-faint">
                        {row.detail} · {formatWhen(row.when)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[13px] font-semibold tabular-nums text-ink">
                        {formatUsdt(row.amountUsdt)}
                      </p>
                      <div className="mt-1 flex justify-end">
                        <Status status={row.status} />
                      </div>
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
