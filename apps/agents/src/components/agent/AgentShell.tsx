"use client";

import { useUnreadNotifications } from "@/hooks/useUnreadNotifications";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/cn";
import { matchPortalPath, portalHref } from "@/lib/portals";
import { useAppStore } from "@/lib/store";
import { Bell, Home, LogOut, Megaphone, MessageSquare, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, type ReactNode } from "react";

const AGENT_MARK = "/brand/agent-mark.svg";

const links = [
  { path: "/", label: "Home", icon: Home },
  { path: "/ad", label: "Ads", icon: Megaphone },
  { path: "/orders", label: "Orders", icon: MessageSquare },
  { path: "/users", label: "Members", icon: Users },
] as const;

export function AgentShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const logout = useAppStore((s) => s.logout);
  const sessionUserId = useAppStore((s) => s.session?.userId ?? null);
  const sessionPhone = useAppStore((s) => s.session?.phone ?? "");
  const users = useAppStore((s) => s.users);
  const { unread } = useUnreadNotifications(Boolean(sessionUserId));

  const me = useMemo(
    () => users.find((u) => u.id === sessionUserId) ?? null,
    [users, sessionUserId],
  );

  const homeHref = portalHref("agent", "/");
  const displayName = me?.name?.trim() || "Agent";
  const username = me?.username || sessionPhone || "";
  // Order chat: full-screen composer — hide bottom tabs.
  const hideTabbar = /^\/orders\/[^/]+\/?$/.test(pathname);

  return (
    <div className="relative mx-auto min-h-screen w-full max-w-lg mesh-soft md:max-w-3xl">
      <header className="sticky top-0 z-30 border-b border-line/80 bg-bg-elevated/90 backdrop-blur-xl">
        <div className="flex min-h-[52px] items-center justify-between gap-2 px-3.5 pt-[max(0.35rem,env(safe-area-inset-top))] pb-1.5 md:px-5">
          <Link href={homeHref} className="flex min-w-0 items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/zingpay-z.svg"
              alt=""
              width={26}
              height={26}
              className="h-6.5 w-6.5 shrink-0"
            />
            <div className="min-w-0">
              <p className="truncate font-display text-[15px] font-semibold tracking-tight text-ink">
                {BRAND.name}
              </p>
              <p className="truncate text-[10px] text-ink-faint">
                {displayName}
                {username ? ` · @${username}` : ""}
              </p>
            </div>
          </Link>
          <div className="flex shrink-0 items-center gap-1.5">
            <Link
              href={portalHref("agent", "/inbox")}
              aria-label={unread > 0 ? `${unread} unread chats` : "Inbox"}
              className="ios-press relative inline-flex h-11 w-11 items-center justify-center rounded-full border border-line text-ink"
            >
              <Bell size={15} />
              {unread > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-0.5 text-[9px] font-bold leading-none text-white">
                  {unread > 9 ? "9+" : unread}
                </span>
              ) : null}
            </Link>
            <button
              type="button"
              aria-label="Log out"
              className="ios-press inline-flex h-11 w-11 items-center justify-center rounded-full border border-line text-ink-soft"
              onClick={() => {
                void logout().finally(() => {
                  window.location.href = homeHref;
                });
              }}
            >
              <LogOut size={15} />
            </button>
            <span className="inline-flex h-9 w-9 overflow-hidden rounded-full border border-line">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={AGENT_MARK}
                alt=""
                width={36}
                height={36}
                className="h-full w-full object-cover"
              />
            </span>
          </div>
        </div>
      </header>

      <main
        className={cn(
          "relative z-10 px-3.5 pt-3 md:px-5",
          hideTabbar
            ? "pb-[max(0.75rem,env(safe-area-inset-bottom))]"
            : "pb-[calc(68px+env(safe-area-inset-bottom))]",
        )}
      >
        {children}
      </main>

      {!hideTabbar ? (
        <nav className="glass-tabbar fixed inset-x-0 bottom-0 z-40">
          <div className="mx-auto w-full max-w-lg px-2 pt-1 pb-[max(8px,env(safe-area-inset-bottom))] md:max-w-3xl">
            <ul className="mx-auto grid max-w-lg grid-cols-4 gap-0.5">
              {links.map((tab) => {
                const href = portalHref("agent", tab.path);
                const active = matchPortalPath(pathname, "agent", tab.path);
                const Icon = tab.icon;
                return (
                  <li key={tab.path}>
                    <Link
                      href={href}
                      className={cn(
                        "ios-press relative flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1 text-[10px] font-semibold tracking-wide transition-colors",
                        active
                          ? "bg-accent-soft text-accent"
                          : "text-ink-faint hover:text-ink-soft",
                      )}
                    >
                      <span className="relative">
                        <Icon size={17} strokeWidth={active ? 2.4 : 1.9} />
                        {tab.path === "/orders" && unread > 0 ? (
                          <span className="absolute -right-1.5 -top-1 h-2 w-2 rounded-full bg-danger" />
                        ) : null}
                      </span>
                      <span>{tab.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </nav>
      ) : null}
    </div>
  );
}

export function AgentPage({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="min-w-0">
          <h1 className="font-display text-[1.35rem] font-semibold tracking-tight text-ink">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-0.5 max-w-xl text-[12px] leading-relaxed text-ink-soft">
              {subtitle}
            </p>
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
  open: "bg-warning-soft text-warning",
  paid: "bg-accent-soft text-accent",
  approved: "bg-success-soft text-success",
  completed: "bg-success-soft text-success",
  cancelled: "bg-black/[0.05] text-ink-soft",
  disputed: "bg-danger-soft text-danger",
  rejected: "bg-danger-soft text-danger",
  active: "bg-success-soft text-success",
  locked: "bg-danger-soft text-danger",
  paused: "bg-black/[0.05] text-ink-soft",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold capitalize",
        statusTones[status] ?? "bg-black/[0.05] text-ink-soft",
      )}
    >
      {status}
    </span>
  );
}

export function formatUsdt(n: number) {
  return `${n.toLocaleString("en-IN", { maximumFractionDigits: 4 })} USDT`;
}

export function formatInr(n: number) {
  return `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

export function formatWhen(iso: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
