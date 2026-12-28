"use client";

import { formatWhen, PageIntro } from "@/components/superadmin/SuperShell";
import { Card, StatPill } from "@/components/ui/Card";
import { apiGet } from "@/lib/api/client";
import { auditLabel } from "@/lib/audit-labels";
import { formatInr, formatUsdt } from "@/lib/format";
import { cn } from "@/lib/cn";
import {
  ArrowDownToLine,
  ArrowUpRight,
  MessageSquare,
  Shield,
  SlidersHorizontal,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type Overview = {
  generatedAt: string;
  settings: {
    usdtInrRate: number;
    minUsdtDeposit: number;
    hasTrc20: boolean;
    hasBep20: boolean;
  };
  counts: {
    members: number;
    membersActive: number;
    membersLocked: number;
    agents: number;
    agentsLocked: number;
    pendingDeposits: number;
    activeAds: number;
    sellOpen: number;
    sellPaid: number;
    sellDisputed: number;
    sellCompleted: number;
  };
  volume: {
    depositsApprovedTodayUsdt: number;
    depositsApprovedAllUsdt: number;
    sellsCompletedUsdt: number;
    sellsCompletedInr: number;
  };
  queues: {
    pendingDeposits: {
      id: string;
      amountUsdt: number;
      network: string;
      userName: string;
      userPhone: string;
      createdAt: string;
    }[];
    attentionOrders: {
      id: string;
      amountUsdt: number;
      amountInr: number;
      status: string;
      userName: string;
      agentName: string;
      createdAt: string;
    }[];
  };
  audits: {
    id: string;
    action: string;
    actorRole: string;
    meta: string;
    createdAt: string;
  }[];
};

export default function SuperAdminOverviewPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await apiGet<Overview>("/api/admin/overview");
    if (!res.ok) {
      setError(res.error);
      setData(null);
    } else {
      setError("");
      setData(res.data);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [load]);

  const c = data?.counts;
  const v = data?.volume;
  const s = data?.settings;

  return (
    <div className="rise space-y-5">
      <PageIntro
        title="Overview"
        lede="Live ops — deposits, P2P sells, agents, and platform rate."
      />

      {error ? (
        <p className="rounded-2xl bg-danger-soft px-3 py-2 text-[13px] font-medium text-danger">
          {error}
        </p>
      ) : null}

      {loading && !data ? (
        <p className="text-[13px] text-ink-soft">Loading analytics…</p>
      ) : data ? (
        <>
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatPill
              label="Pending deposits"
              value={String(c?.pendingDeposits ?? 0)}
              tone={(c?.pendingDeposits || 0) > 0 ? "warning" : "success"}
            />
            <StatPill
              label="Open sells"
              value={String(c?.sellOpen ?? 0)}
              tone={(c?.sellOpen || 0) > 0 ? "warning" : "default"}
            />
            <StatPill
              label="Disputed"
              value={String(c?.sellDisputed ?? 0)}
              tone={(c?.sellDisputed || 0) > 0 ? "warning" : "default"}
            />
            <StatPill
              label="Live ads"
              value={String(c?.activeAds ?? 0)}
              tone="accent"
            />
          </section>

          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Link href="/members" className="block">
              <StatPill label="Members" value={String(c?.members ?? 0)} />
            </Link>
            <Link href="/members" className="block">
              <StatPill
                label="Active members"
                value={String(c?.membersActive ?? 0)}
                tone="accent"
              />
            </Link>
            <StatPill label="Agents" value={String(c?.agents ?? 0)} />
            <StatPill
              label="Locked agents"
              value={String(c?.agentsLocked ?? 0)}
              tone={(c?.agentsLocked || 0) > 0 ? "warning" : "default"}
            />
          </section>

          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
                Approved today
              </p>
              <p className="font-display text-[1.25rem] font-semibold tabular-nums text-ink">
                {formatUsdt(v?.depositsApprovedTodayUsdt || 0)}
              </p>
            </Card>
            <Card className="space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
                All approved deposits
              </p>
              <p className="font-display text-[1.25rem] font-semibold tabular-nums text-ink">
                {formatUsdt(v?.depositsApprovedAllUsdt || 0)}
              </p>
            </Card>
            <Card className="space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
                Completed sells
              </p>
              <p className="font-display text-[1.25rem] font-semibold tabular-nums text-ink">
                {formatUsdt(v?.sellsCompletedUsdt || 0)}
              </p>
            </Card>
            <Card className="space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
                Platform rate
              </p>
              <p className="font-display text-[1.25rem] font-semibold tabular-nums text-accent">
                {formatInr(s?.usdtInrRate || 0)}
              </p>
              <p className="text-[11px] text-ink-faint">
                Wallets{" "}
                {[s?.hasTrc20 ? "TRC20" : null, s?.hasBep20 ? "BEP20" : null]
                  .filter(Boolean)
                  .join(" · ") || "not set"}
              </p>
            </Card>
          </section>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                href: "/deposits",
                title: "Deposit queue",
                body: `${c?.pendingDeposits || 0} waiting`,
                icon: ArrowDownToLine,
              },
              {
                href: "/orders",
                title: "Sell orders",
                body: `${c?.sellOpen || 0} open · ${c?.sellDisputed || 0} disputed`,
                icon: MessageSquare,
              },
              {
                href: "/agents",
                title: "Agents",
                body: `${c?.agents || 0} desks · ${c?.activeAds || 0} live ads`,
                icon: Shield,
              },
              {
                href: "/platform",
                title: "Platform",
                body: `Rate ${formatInr(s?.usdtInrRate || 0)}`,
                icon: SlidersHorizontal,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="ios-press flex items-start gap-3 rounded-[18px] border border-line bg-bg-elevated p-4 hover:ring-1 hover:ring-accent/20"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                    <Icon size={18} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1 font-display text-[15px] font-semibold text-ink">
                      {item.title}
                      <ArrowUpRight size={14} className="text-ink-faint" />
                    </span>
                    <span className="mt-0.5 block text-[12px] text-ink-soft">
                      {item.body}
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <div className="flex items-center justify-between gap-2">
                <p className="font-display text-[15px] font-semibold">
                  Deposit queue
                </p>
                <Link
                  href="/deposits"
                  className="text-[12px] font-semibold text-accent"
                >
                  Open
                </Link>
              </div>
              {data.queues.pendingDeposits.length === 0 ? (
                <p className="mt-3 text-[13px] text-ink-soft">Queue clear.</p>
              ) : (
                <ul className="mt-2">
                  {data.queues.pendingDeposits.map((row) => (
                    <li
                      key={row.id}
                      className="flex items-start justify-between gap-3 border-t border-line py-3 first:border-0"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold text-ink">
                          {row.userName || row.userPhone || "Member"}
                        </p>
                        <p className="text-[11px] text-ink-faint">
                          {row.network} · {formatWhen(row.createdAt)}
                        </p>
                      </div>
                      <p className="shrink-0 text-[13px] font-semibold tabular-nums">
                        {formatUsdt(row.amountUsdt)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <div className="flex items-center justify-between gap-2">
                <p className="font-display text-[15px] font-semibold">
                  Sell attention
                </p>
                <Link
                  href="/orders"
                  className="text-[12px] font-semibold text-accent"
                >
                  Open
                </Link>
              </div>
              {data.queues.attentionOrders.length === 0 ? (
                <p className="mt-3 text-[13px] text-ink-soft">
                  No open or disputed sells.
                </p>
              ) : (
                <ul className="mt-2">
                  {data.queues.attentionOrders.map((row) => (
                    <li
                      key={row.id}
                      className="flex items-start justify-between gap-3 border-t border-line py-3 first:border-0"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold text-ink">
                          {row.userName || "Member"} → {row.agentName || "Agent"}
                        </p>
                        <p className="text-[11px] text-ink-faint">
                          <span
                            className={cn(
                              "mr-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold capitalize",
                              row.status === "disputed"
                                ? "bg-danger-soft text-danger"
                                : "bg-warning-soft text-warning",
                            )}
                          >
                            {row.status}
                          </span>
                          {formatWhen(row.createdAt)}
                        </p>
                      </div>
                      <p className="shrink-0 text-[13px] font-semibold tabular-nums">
                        {formatUsdt(row.amountUsdt)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <Card>
            <div className="flex items-center justify-between gap-2">
              <p className="font-display text-[15px] font-semibold">
                Recent audit
              </p>
              <Link
                href="/audit"
                className="text-[12px] font-semibold text-accent"
              >
                All events
              </Link>
            </div>
            {data.audits.length === 0 ? (
              <p className="mt-3 text-[13px] text-ink-soft">No events yet.</p>
            ) : (
              <ul className="mt-2">
                {data.audits.map((row) => (
                  <li
                    key={row.id}
                    className="flex items-start justify-between gap-3 border-t border-line py-3 first:border-0"
                  >
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-ink">
                        {auditLabel(row.action)}
                      </p>
                      <p className="truncate text-[11px] text-ink-faint">
                        {row.actorRole}
                        {row.meta ? ` · ${row.meta}` : ""}
                      </p>
                    </div>
                    <time className="shrink-0 text-[11px] text-ink-faint">
                      {formatWhen(row.createdAt)}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      ) : null}
    </div>
  );
}
