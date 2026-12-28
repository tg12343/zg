"use client";

import {
  AgentPage,
  StatusBadge,
  formatUsdt,
} from "@/components/agent/AgentShell";
import { LoadMore, usePagedList } from "@/components/ui/LoadMore";
import { apiGet } from "@/lib/api/client";
import { cn } from "@/lib/cn";
import { portalHref } from "@/lib/portals";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

type Order = {
  id: string;
  amountUsdt: number;
  amountInr: number;
  rate: number;
  status: string;
  userName?: string;
  userPhone?: string;
  createdAt: string;
};

type Filter = "open" | "paid" | "all" | "completed" | "cancelled";

export default function AgentOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState<Filter>("open");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const res = await apiGet<{ orders: Order[] }>("/api/agent/sell-orders");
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
    void load();
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [load]);

  const openCount = useMemo(
    () =>
      orders.filter((o) => o.status === "open" || o.status === "paid").length,
    [orders],
  );

  const filtered = useMemo(() => {
    if (filter === "all") return orders;
    if (filter === "open") {
      return orders.filter((o) => o.status === "open" || o.status === "paid");
    }
    return orders.filter((o) => o.status === filter);
  }, [orders, filter]);
  const page = usePagedList(filtered, 20);

  const tabs: { id: Filter; label: string }[] = [
    { id: "open", label: openCount > 0 ? `Active · ${openCount}` : "Active" },
    { id: "paid", label: "Paid" },
    { id: "completed", label: "Done" },
    { id: "cancelled", label: "Cancelled" },
    { id: "all", label: "All" },
  ];

  return (
    <AgentPage
      title="Orders"
      subtitle="Private sell chats with members who tapped your ad."
    >
      {error ? (
        <p className="rounded-2xl bg-danger-soft px-3 py-2 text-[13px] font-medium text-danger">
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
              "ios-press min-h-11 shrink-0 rounded-full px-3 text-[12px] font-semibold",
              filter === t.id ? "bg-white text-ink shadow-sm" : "text-ink-soft",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading && orders.length === 0 ? (
        <p className="text-[13px] text-ink-soft">Loading…</p>
      ) : error ? null : filtered.length === 0 ? (
        <div className="rounded-[18px] border border-dashed border-line bg-bg-elevated px-4 py-10 text-center">
          <p className="text-[14px] font-semibold text-ink">No orders here</p>
          <p className="mt-1 text-[12px] text-ink-soft">
            Publish your ad so members can start a chat.
          </p>
          <Link
            href={portalHref("agent", "/ad")}
            className="ios-press mt-4 inline-flex min-h-11 items-center rounded-full bg-navy px-4 text-[13px] font-semibold text-white"
          >
            Edit my ad
          </Link>
        </div>
      ) : (
        <>
          <ul className="space-y-2">
            {page.visible.map((o) => (
              <li key={o.id}>
                <Link
                  href={portalHref("agent", `/orders/${o.id}`)}
                  className="ios-press flex items-center gap-3 rounded-[14px] border border-line bg-bg-elevated px-3.5 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-[14px] font-semibold text-ink">
                        {o.userName || "Member"}
                      </p>
                      <StatusBadge status={o.status} />
                    </div>
                    <p className="mt-0.5 text-[12px] text-ink-faint">
                      {formatUsdt(o.amountUsdt)} · ₹
                      {o.amountInr.toLocaleString("en-IN")} @ ₹{o.rate}
                      {o.userPhone ? ` · ${o.userPhone}` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] font-semibold text-accent">
                    Chat
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-ink-faint" />
                </Link>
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
    </AgentPage>
  );
}
