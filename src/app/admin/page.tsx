"use client";

import { AdminPage, formatInr, formatUsdt } from "@/components/admin/AdminShell";
import { StatPill } from "@/components/ui/Card";
import { useAppStore } from "@/lib/store";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpRight,
  IndianRupee,
  ListChecks,
  MessageCircle,
  Settings,
  Users,
  Wallet,
} from "lucide-react";
import Link from "next/link";

export default function AdminDashboardPage() {
  const users = useAppStore((s) => s.users);
  const deposits = useAppStore((s) => s.deposits);
  const inrDeposits = useAppStore((s) => s.inrDeposits);
  const sellOrders = useAppStore((s) => s.sellOrders);
  const tasks = useAppStore((s) => s.tasks);
  const support = useAppStore((s) => s.support);
  const settings = useAppStore((s) => s.settings);

  const pendingUsdt = deposits.filter((d) => d.status === "pending").length;
  const pendingInr = inrDeposits.filter((d) => d.status === "pending").length;
  const pendingSell = sellOrders.filter((o) => o.status === "pending").length;
  const approvedUsdt = deposits
    .filter((d) => d.status === "approved")
    .reduce((sum, d) => sum + d.amountUsdt, 0);
  const threads = new Set(support.map((m) => m.phone)).size;

  const tiles = [
    {
      href: "/deposits",
      title: "USDT deposits",
      detail: "Review TRC20 and BEP20 credits",
      meta: `${pendingUsdt} pending`,
      icon: ArrowDownToLine,
    },
    {
      href: "/inr-deposits",
      title: "INR deposits",
      detail: "Approve rupee proofs and the minimum",
      meta: `${pendingInr} pending`,
      icon: IndianRupee,
    },
    {
      href: "/sell-orders",
      title: "Sell orders",
      detail: "Settle P2P USDT to INR payouts",
      meta: `${pendingSell} pending`,
      icon: ArrowLeftRight,
    },
    {
      href: "/users",
      title: "Users",
      detail: "Lock accounts and adjust balances",
      meta: `${users.length} registered`,
      icon: Users,
    },
    {
      href: "/gateways",
      title: "Gateways",
      detail: "TRC20 and BEP20 receive addresses",
      meta: "Wallets",
      icon: Wallet,
    },
    {
      href: "/settings",
      title: "Settings",
      detail: "Rate, commissions, limits, and links",
      meta: formatInr(settings.usdtInrRate),
      icon: Settings,
    },
    {
      href: "/tasks",
      title: "Tasks",
      detail: "Reward tasks shown to members",
      meta: `${tasks.length} live`,
      icon: ListChecks,
    },
    {
      href: "/support",
      title: "Support",
      detail: "Reply to member conversations",
      meta: `${threads} threads`,
      icon: MessageCircle,
    },
  ];

  return (
    <AdminPage
      eyebrow="Dashboard"
      title="Master Controller"
      subtitle="Operate deposits, payouts, members, and platform settings from one desk."
    >
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatPill label="Total users" value={users.length.toLocaleString("en-IN")} />
        <StatPill
          label="Pending deposits"
          value={(pendingUsdt + pendingInr).toLocaleString("en-IN")}
          tone="warning"
        />
        <StatPill label="Approved USDT" value={formatUsdt(approvedUsdt)} tone="success" />
        <StatPill
          label="Current rate"
          value={formatInr(settings.usdtInrRate)}
          tone="accent"
        />
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {tiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <Link
              key={tile.href}
              href={tile.href}
              className="glass-card ios-press group rounded-[22px] p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                  <Icon size={18} />
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-faint">
                  {tile.meta}
                  <ArrowUpRight size={13} className="text-ink-faint transition group-hover:text-accent" />
                </span>
              </div>
              <p className="mt-4 font-display text-[17px] font-semibold tracking-tight text-ink">
                {tile.title}
              </p>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">{tile.detail}</p>
            </Link>
          );
        })}
      </section>
    </AdminPage>
  );
}
