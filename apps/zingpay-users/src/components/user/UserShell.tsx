"use client";

import { NotifBell } from "@/components/ui/NotifBell";
import { useUnreadNotifications } from "@/hooks/useUnreadNotifications";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/cn";
import { matchPortalPath, portalHref } from "@/lib/portals";
import { useAppStore } from "@/lib/store";
import {
  ArrowDownToLine,
  History,
  Home,
  Menu,
  Users,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const tabs = [
  { path: "/home", label: "Home", icon: Home },
  { path: "/deposit", label: "Deposit", icon: ArrowDownToLine },
  { path: "/sell", label: "Sell", icon: Wallet },
  { path: "/team", label: "Team", icon: Users },
  { path: "/profile/order-history", label: "History", icon: History },
] as const;

export function UserShell({
  children,
  title,
  right,
  hideTabbar,
  wide,
}: {
  children: ReactNode;
  title?: string;
  right?: ReactNode;
  hideTabbar?: boolean;
  wide?: boolean;
}) {
  const pathname = usePathname();
  const showBrand = !title || title === BRAND.name;
  const session = useAppStore((s) => s.session);
  const user = useAppStore(
    (s) => s.users.find((u) => u.id === s.session?.userId) ?? null,
  );
  const { unread } = useUnreadNotifications(Boolean(session));
  const profileHref = portalHref("app", "/profile");
  const profileActive =
    matchPortalPath(pathname, "app", "/profile") &&
    !matchPortalPath(pathname, "app", "/profile/order-history");
  const initial = (user?.name?.trim()?.[0] || "Z").toUpperCase();

  return (
    <div
      className={cn(
        "relative mx-auto min-h-screen w-full mesh-soft",
        wide ? "max-w-5xl" : "max-w-lg",
      )}
    >
      <header className="sticky top-0 z-30 border-b border-line/80 bg-bg-elevated/90 backdrop-blur-xl">
        <div className="flex min-h-[52px] items-center justify-between gap-2 px-3.5 pt-[max(0.35rem,env(safe-area-inset-top))] pb-1.5 md:px-5">
          <div className="flex min-w-0 items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/zingpay-z.svg"
              alt=""
              width={26}
              height={26}
              className="h-6.5 w-6.5 shrink-0"
            />
            <p className="truncate font-display text-[15px] font-semibold tracking-tight text-ink">
              {showBrand ? BRAND.name : title}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {right}
            <NotifBell unread={unread} />
            <Link
              href={profileHref}
              aria-label="Open profile menu"
              aria-current={profileActive ? "page" : undefined}
              className={cn(
                "ios-press inline-flex h-11 items-center gap-1 rounded-full border border-line bg-bg-elevated pl-0.5 pr-2 transition",
                profileActive
                  ? "border-accent/40 bg-accent-soft"
                  : "hover:border-line-strong",
              )}
            >
              <span className="relative flex h-7 w-7 items-center justify-center overflow-hidden rounded-full">
                {user?.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.avatarUrl}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center bg-accent-soft font-display text-[11px] font-semibold text-accent">
                    {initial}
                  </span>
                )}
                {unread > 0 ? (
                  <span className="absolute right-0 top-0 h-2 w-2 rounded-full bg-danger ring-2 ring-bg-elevated" />
                ) : null}
              </span>
              <Menu size={16} strokeWidth={2.2} className="text-ink-soft" />
            </Link>
          </div>
        </div>
      </header>

      <main
        className={cn(
          "relative z-10 px-3.5 pt-4 md:px-5",
          hideTabbar
            ? "pb-[max(2rem,calc(1rem+env(safe-area-inset-bottom,0px)))]"
            : "safe-pb",
        )}
      >
        {children}
      </main>

      {!hideTabbar ? (
        <nav className="glass-tabbar fixed inset-x-0 bottom-0 z-40">
          <div
            className={cn(
              "mx-auto w-full px-1.5 pt-1 pb-[max(6px,env(safe-area-inset-bottom))]",
              wide ? "max-w-5xl" : "max-w-lg",
            )}
          >
            <ul className="grid grid-cols-5 gap-0.5">
              {tabs.map((tab) => {
                const href = portalHref("app", tab.path);
                const active = matchPortalPath(pathname, "app", tab.path);
                const Icon = tab.icon;
                return (
                  <li key={tab.path}>
                    <Link
                      href={href}
                      className={cn(
                        "ios-press flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1 text-[9px] font-semibold tracking-wide transition-colors sm:text-[10px]",
                        active
                          ? "bg-accent-soft text-accent"
                          : "text-ink-faint hover:text-ink-soft",
                      )}
                    >
                      <Icon size={18} strokeWidth={active ? 2.4 : 1.9} />
                      <span className="leading-none">{tab.label}</span>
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
