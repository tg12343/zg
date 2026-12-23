"use client";

import { formatWhen, PageIntro } from "@/components/superadmin/SuperShell";
import { LoadMore, usePagedList } from "@/components/ui/LoadMore";
import { apiGet } from "@/lib/api/client";
import { cn } from "@/lib/cn";
import { formatInr, formatUsdt } from "@/lib/format";
import { useCallback, useEffect, useState } from "react";

type Order = {
  id: string;
  amountUsdt: number;
  amountInr: number;
  rate: number;
  status: string;
  userName?: string;
  userPhone?: string;
  agentName?: string;
  agentUsername?: string;
  createdAt: string;
};

type Filter = "attention" | "open" | "paid" | "disputed" | "completed" | "all";

const tones: Record<string, string> = {
  open: "bg-warning-soft text-warning",
  paid: "bg-accent-soft text-accent",
  completed: "bg-success-soft text-success",
  cancelled: "bg-black/[0.05] text-ink-soft",
  disputed: "bg-danger-soft text-danger",
};

export default function AdminOrdersPage() {
  const [filter, setFilter] = useState<Filter>("attention");
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (status: Filter) => {
    setLoading(true);
    const res = await apiGet<{ orders: Order[] }>(
      `/api/admin/sell-orders?status=${status}`,
    );
    if (!res.ok) {
      setError(res.error);
      setOrders([]);
    } else {
      setError("");
      setOrders(res.data.orders);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load(filter);
  }, [filter, load]);

  const page = usePagedList(orders, 20);

  const tabs: { id: Filter; label: string }[] = [
    { id: "attention", label: "Attention" },
    { id: "open", label: "Open" },
    { id: "paid", label: "Paid" },
    { id: "disputed", label: "Disputed" },
    { id: "completed", label: "Completed" },
    { id: "all", label: "All" },
  ];

  return (
    <div className="space-y-4">
      <PageIntro
        title="Sell orders"
        lede="Monitor P2P sells across all agents. Chat stays private to each agent and member."
      />

      {error ? (
        <p className="rounded-xl bg-danger-soft px-3 py-2 text-[12px] font-medium text-danger">
          {error}
        </p>
      ) : null}

      <div className="flex gap-1 overflow-x-auto rounded-full bg-black/[0.04] p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={cn(
              "ios-press min-h-9 shrink-0 rounded-full px-3 text-[12px] font-semibold",
              filter === t.id ? "bg-white text-ink shadow-sm" : "text-ink-soft",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-[13px] text-ink-soft">Loading…</p>
      ) : error ? null : orders.length === 0 ? (
        <div className="rounded-[14px] border border-dashed border-line bg-bg-elevated px-4 py-10 text-center text-[13px] text-ink-soft">
          No orders in this filter.
        </div>
      ) : (
        <>
          <ul className="space-y-2">
            {page.visible.map((o) => (
              <li
                key={o.id}
                className="rounded-[14px] border border-line bg-bg-elevated px-3.5 py-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[14px] font-semibold text-ink">
                        {o.userName || o.userPhone || "Member"}
                      </p>
                      <span className="text-[12px] text-ink-faint">→</span>
                      <p className="text-[14px] font-semibold text-ink">
                        {o.agentName || o.agentUsername || "Agent"}
                      </p>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize",
                          tones[o.status] || "bg-black/[0.05] text-ink-soft",
                        )}
                      >
                        {o.status}
                      </span>
                    </div>
                    <p className="mt-1 text-[12px] text-ink-faint">
                      {formatWhen(o.createdAt)} · rate {formatInr(o.rate)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[14px] font-semibold tabular-nums text-ink">
                      {formatUsdt(o.amountUsdt)}
                    </p>
                    <p className="text-[12px] tabular-nums text-ink-soft">
                      {formatInr(o.amountInr)}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <LoadMore
            shown={page.shown}
            total={page.total}
            onMore={page.loadMore}
          />
        </>
      )}
    </div>
  );
}
