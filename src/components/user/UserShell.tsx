"use client";

import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/cn";
import { matchPortalPath, portalHref } from "@/lib/portals";
import {
  ArrowDownToLine,
  Home,
  Users,
  UserRound,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const tabs = [
  { path: "/", label: "Home", icon: Home },
  { path: "/deposit", label: "Deposit", icon: ArrowDownToLine },
  { path: "/sell", label: "Sell USDT", icon: Wallet },
  { path: "/team", label: "Team", icon: Users },
  { path: "/profile", label: "Profile", icon: UserRound },
] as const;

export function UserShell({
  children,
  title,
  right,
  hideTabbar,
}: {
  children: ReactNode;
  title?: string;
  right?: ReactNode;
  hideTabbar?: boolean;
}) {
  const pathname = usePathname();

  return (
    <div className="relative mx-auto min-h-screen max-w-lg">
      <div className="atmosphere">
        <div className="orb orb-a" />
        <div className="orb orb-b" />
      </div>

      <header className="sticky top-0 z-30 px-4 pt-[max(12px,env(safe-area-inset-top))] pb-2">
        <div className="glass-nav flex items-center justify-between rounded-full px-4 py-2.5">
          <div className="min-w-0">
            <p className="font-display text-[15px] font-semibold tracking-tight text-ink">
              {title ?? BRAND.name}
            </p>
            <p className="text-[10px] uppercase tracking-[0.16em] text-ink-faint">
              {BRAND.tagline}
            </p>
          </div>
          {right}
        </div>
      </header>

      <main className={cn("relative z-10 px-4 pt-2", hideTabbar ? "pb-8" : "safe-pb")}>
        {children}
      </main>

      {!hideTabbar ? (
        <nav className="glass-tabbar fixed inset-x-0 bottom-0 z-40 mx-auto max-w-lg px-2 pb-[max(8px,env(safe-area-inset-bottom))] pt-2">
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
                      "ios-press flex flex-col items-center gap-0.5 rounded-2xl px-1 py-2 text-[10px] font-semibold",
                      active ? "bg-accent-soft/70 text-accent" : "text-ink-faint",
                    )}
                  >
                    <Icon size={20} strokeWidth={active ? 2.4 : 2} />
                    <span>{tab.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      ) : null}
    </div>
  );
}
