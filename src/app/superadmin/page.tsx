"use client";

import { actorName, formatWhen, PageIntro } from "@/components/superadmin/SuperShell";
import { Card, StatPill } from "@/components/ui/Card";
import { useAppStore } from "@/lib/store";
import { Activity, ArrowUpRight, ScrollText, Shield, SlidersHorizontal } from "lucide-react";
import Link from "next/link";

const shortcuts = [
  {
    href: "/superadmin/admins",
    title: "Admins",
    body: "Promote an existing mobile or open a new admin account.",
    icon: Shield,
  },
  {
    href: "/superadmin/audit",
    title: "Audit",
    body: "Read sign-ins, role changes, and settings updates, newest first.",
    icon: ScrollText,
  },
  {
    href: "/superadmin/platform",
    title: "Platform",
    body: "Edit rates, commission, wallets, and the APK link.",
    icon: SlidersHorizontal,
  },
  {
    href: "/superadmin/health",
    title: "Health",
    body: "Users, deposits, sell orders, and where the store is saved.",
    icon: Activity,
  },
  {
    href: "/admin",
    title: "Ops console",
    body: "Day-to-day deposits, sells, and support.",
    icon: ArrowUpRight,
  },
] as const;

export default function SuperAdminOverviewPage() {
  const users = useAppStore((s) => s.users);
  const deposits = useAppStore((s) => s.deposits);
  const inrDeposits = useAppStore((s) => s.inrDeposits);
  const sellOrders = useAppStore((s) => s.sellOrders);
  const audits = useAppStore((s) => s.audits);

  const counts = {
    user: users.filter((u) => u.role === "user").length,
    admin: users.filter((u) => u.role === "admin").length,
    superadmin: users.filter((u) => u.role === "superadmin").length,
  };
  const pendingUsdt = deposits.filter((d) => d.status === "pending").length;
  const pendingInr = inrDeposits.filter((d) => d.status === "pending").length;
  const pendingSells = sellOrders.filter((o) => o.status === "pending").length;
  const recent = audits
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6);

  return (
    <div className="rise space-y-5">
      <PageIntro
        title="Overview"
        lede="Role counts, pending operations, and the latest audit events stored on this browser."
      />

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatPill label="Users" value={String(counts.user)} />
        <StatPill label="Admins" value={String(counts.admin)} tone="accent" />
        <StatPill label="Super admins" value={String(counts.superadmin)} tone="accent" />
        <StatPill label="Accounts" value={String(users.length)} />
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatPill
          label="Pending USDT"
          value={String(pendingUsdt)}
          tone={pendingUsdt > 0 ? "warning" : "success"}
        />
        <StatPill
          label="Pending INR"
          value={String(pendingInr)}
          tone={pendingInr > 0 ? "warning" : "success"}
        />
        <StatPill
          label="Pending sells"
          value={String(pendingSells)}
          tone={pendingSells > 0 ? "warning" : "success"}
        />
      </section>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <div className="flex items-center justify-between gap-3">
            <p className="font-display text-[15px] font-semibold">Recent audits</p>
            <Link href="/superadmin/audit" className="text-[12px] font-semibold text-accent">
              View all
            </Link>
          </div>
          {recent.length === 0 ? (
            <p className="mt-3 text-[13px] leading-relaxed text-ink-soft">
              No events yet. Sign-in, role changes, deposit decisions, and settings saves appear here.
            </p>
          ) : (
            <ul className="mt-3">
              {recent.map((row) => (
                <li key={row.id} className="border-t border-line py-3 first:border-t-0">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-[13px] font-semibold text-ink">{row.action}</p>
                    <time className="shrink-0 text-[11px] text-ink-faint">{formatWhen(row.createdAt)}</time>
                  </div>
                  <p className="mt-0.5 text-[12px] text-ink-soft">
                    {actorName(users, row)} · {row.actorRole}
                  </p>
                  {row.meta ? (
                    <p className="mt-0.5 break-all text-[12px] text-ink-faint">{row.meta}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="grid gap-3 sm:grid-cols-2 lg:col-span-2 lg:grid-cols-1">
          {shortcuts.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="glass-card ios-press block rounded-[22px] p-4 hover:ring-1 hover:ring-accent/25"
              >
                <Icon className="text-accent" size={18} />
                <p className="mt-2 font-display text-[15px] font-semibold">{item.title}</p>
                <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">{item.body}</p>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
