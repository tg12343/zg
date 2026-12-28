"use client";

import { Button } from "@/components/ui/Button";
import { NotifBell } from "@/components/ui/NotifBell";
import { useUnreadNotifications } from "@/hooks/useUnreadNotifications";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/cn";
import { matchPortalPath, portalHref } from "@/lib/portals";
import { useAppStore } from "@/lib/store";
import type { AuditLog, User } from "@/lib/types";
import {
  ArrowDownToLine,
  Inbox,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  ScrollText,
  Shield,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const nav = [
  { path: "/", label: "Home", icon: LayoutDashboard },
  { path: "/agents", label: "Agents", icon: Shield },
  { path: "/members", label: "Members", icon: Users },
  { path: "/deposits", label: "Deposit", icon: ArrowDownToLine },
  { path: "/inbox", label: "Inbox", icon: Inbox },
  { path: "/orders", label: "Orders", icon: MessageSquare },
  { path: "/platform", label: "Setup", icon: SlidersHorizontal },
  { path: "/audit", label: "Audit", icon: ScrollText },
] as const;

export function formatWhen(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function actorName(users: User[], row: AuditLog) {
  if (row.actorId === "system") return "System";
  const user = users.find((u) => u.id === row.actorId);
  return user ? `${user.name} · ${user.phone}` : row.actorId;
}

export function PageIntro({ title, lede }: { title: string; lede?: string }) {
  return (
    <div>
      <h1 className="font-display text-[1.25rem] font-semibold tracking-tight text-ink">
        {title}
      </h1>
      {lede ? (
        <p className="mt-0.5 text-[12px] leading-snug text-ink-faint">{lede}</p>
      ) : null}
    </div>
  );
}

export function SuperShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const session = useAppStore((s) => s.session);
  const me = useAppStore((s) => s.users.find((u) => u.id === s.session?.userId));
  const logout = useAppStore((s) => s.logout);
  const { unread } = useUnreadNotifications(Boolean(session));

  return (
    <div className="relative min-h-screen mesh-soft">
      <div className="relative z-10 mx-auto w-full max-w-lg px-3.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:max-w-3xl md:px-5">
        <header className="sticky top-0 z-30 -mx-3.5 border-b border-line/80 bg-bg-elevated/90 backdrop-blur-xl md:-mx-5">
          <div className="flex min-h-[52px] items-center justify-between gap-2 px-3.5 pt-[max(0.35rem,env(safe-area-inset-top))] pb-1.5 md:px-5">
            <Link
              href={portalHref("admin", "/")}
              className="flex min-w-0 items-center gap-2"
            >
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
                  {me?.name || "Admin"} · Desk
                </p>
              </div>
            </Link>
            <div className="flex shrink-0 items-center gap-1.5">
              <NotifBell unread={unread} />
              <Button
                type="button"
                size="sm"
                variant="ghost"
                aria-label="Log out"
                className="ios-press h-11 w-11 rounded-full border border-line px-0 text-ink-soft"
                onClick={() => {
                  void logout().finally(() => {
                    window.location.href = portalHref("admin", "/", {
                      absolute: true,
                    });
                  });
                }}
              >
                <LogOut size={15} />
              </Button>
            </div>
          </div>

          <nav className="flex flex-wrap gap-0.5 px-2.5 pb-2.5 pt-1 md:flex-nowrap md:overflow-x-auto md:px-4 md:[-ms-overflow-style:none] md:[scrollbar-width:none] md:[&::-webkit-scrollbar]:hidden">
            {nav.map((item) => {
              const href = portalHref("admin", item.path);
              const active = matchPortalPath(pathname, "admin", item.path);
              const Icon = item.icon;
              const showBadge = item.path === "/inbox" && unread > 0;
              return (
                <Link
                  key={item.path}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "ios-press relative flex min-w-[3.15rem] shrink-0 flex-col items-center gap-0.5 rounded-xl px-1.5 py-1.5 text-[10px] font-semibold transition-colors",
                    active ? "bg-accent-soft text-accent" : "text-ink-faint hover:text-ink-soft",
                  )}
                >
                  <span className="relative flex h-7 w-7 items-center justify-center">
                    <Icon size={16} strokeWidth={active ? 2.4 : 1.9} />
                    {showBadge ? (
                      <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-danger" />
                    ) : null}
                  </span>
                  <span className="leading-none">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </header>

        <main className="mt-4">{children}</main>
      </div>
    </div>
  );
}
