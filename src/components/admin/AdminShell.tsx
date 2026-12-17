"use client";

import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { matchPortalPath, portalHref, wwwHref } from "@/lib/portals";
import { useAppStore } from "@/lib/store";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ChevronLeft,
  IndianRupee,
  LayoutGrid,
  ListChecks,
  LogOut,
  MessageCircle,
  Settings,
  Users,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const links = [
  { path: "/", label: "Dashboard", icon: LayoutGrid, badge: "home" },
  { path: "/deposits", label: "USDT Deposits", icon: ArrowDownToLine, badge: "usdt" },
  { path: "/inr-deposits", label: "INR Deposits", icon: IndianRupee, badge: "inr" },
  { path: "/sell-orders", label: "Sell Orders", icon: ArrowLeftRight, badge: "sell" },
  { path: "/users", label: "Users", icon: Users, badge: "users" },
  { path: "/gateways", label: "Gateways", icon: Wallet, badge: "gateways" },
  { path: "/settings", label: "Settings", icon: Settings, badge: "settings" },
  { path: "/tasks", label: "Tasks", icon: ListChecks, badge: "tasks" },
  { path: "/support", label: "Support", icon: MessageCircle, badge: "support" },
] as const;

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const logout = useAppStore((s) => s.logout);
  const operator = useAppStore(
    (s) => s.users.find((u) => u.id === s.session?.userId)?.name,
  );
  const pendingUsdt = useAppStore((s) =>
    s.deposits.reduce((n, d) => n + (d.status === "pending" ? 1 : 0), 0),
  );
  const pendingInr = useAppStore((s) =>
    s.inrDeposits.reduce((n, d) => n + (d.status === "pending" ? 1 : 0), 0),
  );
  const pendingSell = useAppStore((s) =>
    s.sellOrders.reduce((n, d) => n + (d.status === "pending" ? 1 : 0), 0),
  );

  const counts: Record<string, number> = {
    usdt: pendingUsdt,
    inr: pendingInr,
    sell: pendingSell,
  };

  const onDashboard = matchPortalPath(pathname, "admin", "/");
  const homeHref = portalHref("admin", "/");

  return (
    <div className="relative min-h-screen">
      <div className="atmosphere">
        <div className="orb orb-a" />
        <div className="orb orb-b" />
      </div>

      <div className="relative z-10 mx-auto min-h-screen max-w-7xl">
        <div className="sticky top-0 z-30 px-4 pt-3 lg:px-6">
          <header className="glass-nav flex items-center justify-between gap-3 rounded-full px-3 py-2 sm:px-4">
            <Link href={homeHref} className="min-w-0">
              <p className="truncate font-display text-[15px] font-semibold tracking-tight text-ink">
                DoingPay Admin
              </p>
              <p className="truncate text-[10px] uppercase tracking-[0.16em] text-ink-faint">
                {operator ? operator : "Master Controller"}
              </p>
            </Link>
            <div className="flex shrink-0 items-center gap-1">
              <Link
                href={homeHref}
                className={cn(
                  "ios-press inline-flex items-center gap-1 rounded-full px-3 py-2 text-[13px] font-semibold",
                  onDashboard
                    ? "bg-accent-soft text-accent"
                    : "text-ink-soft hover:bg-black/[0.04] hover:text-ink",
                )}
              >
                <ChevronLeft size={16} />
                Dashboard
              </Link>
              <Button
                variant="ghost"
                className="px-3"
                aria-label="Logout"
                onClick={() => {
                  logout();
                  window.location.href = wwwHref("/auth");
                }}
              >
                <LogOut size={15} />
                <span className="hidden sm:inline">Logout</span>
              </Button>
            </div>
          </header>

          <nav className="mt-2 lg:hidden">
            <div className="glass-card flex gap-1 overflow-x-auto rounded-full p-1.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {links.map((item) => (
                <ShellLink
                  key={item.path}
                  path={item.path}
                  label={item.label}
                  icon={item.icon}
                  count={counts[item.badge] ?? 0}
                  compact
                  pathname={pathname}
                />
              ))}
            </div>
          </nav>
        </div>

        <div className="flex items-start">
          <aside className="sticky top-[5.25rem] hidden w-[248px] shrink-0 self-start px-4 py-4 lg:block">
            <div className="glass-card rounded-[24px] p-2">
              <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
                Control
              </p>
              <div className="flex flex-col gap-0.5">
                {links.map((item) => (
                  <ShellLink
                    key={item.path}
                    path={item.path}
                    label={item.label}
                    icon={item.icon}
                    count={counts[item.badge] ?? 0}
                    pathname={pathname}
                  />
                ))}
              </div>
            </div>
          </aside>

          <main className="min-w-0 flex-1 px-4 py-5 lg:px-6 lg:py-6">{children}</main>
        </div>
      </div>
    </div>
  );
}

function ShellLink({
  path,
  label,
  icon: Icon,
  count,
  pathname,
  compact,
}: {
  path: string;
  label: string;
  icon: typeof LayoutGrid;
  count: number;
  pathname: string;
  compact?: boolean;
}) {
  const href = portalHref("admin", path);
  const active = matchPortalPath(pathname, "admin", path);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "ios-press flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-[13px] font-semibold",
        compact && "shrink-0 rounded-full py-2",
        active
          ? "bg-accent-soft text-accent"
          : "text-ink-soft hover:bg-black/[0.04] hover:text-ink",
      )}
    >
      <Icon size={16} strokeWidth={active ? 2.4 : 2} />
      <span className="whitespace-nowrap">{label}</span>
      {count > 0 ? (
        <span
          className={cn(
            "rounded-full bg-warning-soft px-1.5 text-[10px] font-bold text-warning",
            compact ? "" : "ml-auto",
          )}
        >
          {count}
        </span>
      ) : null}
    </Link>
  );
}

export function AdminPage({
  eyebrow,
  title,
  subtitle,
  action,
  children,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          {eyebrow ? (
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
              {eyebrow}
            </p>
          ) : null}
          <h1 className="font-display text-[1.7rem] font-semibold tracking-tight text-ink">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-ink-soft">{subtitle}</p>
          ) : null}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

const statusTones: Record<string, string> = {
  pending: "bg-warning-soft text-warning",
  approved: "bg-success-soft text-success",
  completed: "bg-accent-soft text-accent",
  rejected: "bg-danger-soft text-danger",
  active: "bg-success-soft text-success",
  locked: "bg-danger-soft text-danger",
  open: "bg-accent-soft text-accent",
  done: "bg-black/[0.05] text-ink-soft",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize",
        statusTones[status] ?? "bg-black/[0.05] text-ink-soft",
      )}
    >
      {status}
    </span>
  );
}

export function StatusFilter<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (next: T) => void;
  options: readonly T[];
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          onClick={() => onChange(opt)}
          className={cn(
            "rounded-full px-3 py-1.5 text-[12px] font-semibold capitalize",
            value === opt ? "bg-ink text-white" : "bg-white/80 text-ink-soft hover:text-ink",
          )}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

export function AdminTable({
  columns,
  children,
  minWidth = "720px",
}: {
  columns: string[];
  children: ReactNode;
  minWidth?: string;
}) {
  return (
    <div className="glass-card overflow-hidden rounded-[22px]">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-[13px]" style={{ minWidth }}>
          <thead>
            <tr className="border-b border-black/[0.06] text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
              {columns.map((column) => (
                <th key={column} scope="col" className="whitespace-nowrap px-4 py-3 font-semibold">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{children}</tbody>
        </table>
      </div>
    </div>
  );
}

export function formatUsdt(n: number) {
  return `${n.toLocaleString("en-IN", { maximumFractionDigits: 4 })} USDT`;
}

export function formatInr(n: number) {
  return `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

export function formatWhen(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const adminTextareaClass =
  "min-h-24 w-full resize-y rounded-2xl border border-line bg-white/90 px-3.5 py-3 text-[15px] text-ink outline-none placeholder:text-ink-faint focus:border-accent/40 focus:ring-4 focus:ring-accent/10";
