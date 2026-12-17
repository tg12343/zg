"use client";

import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { matchPortalPath, portalHref, wwwHref } from "@/lib/portals";
import { useAppStore } from "@/lib/store";
import type { AuditLog, User } from "@/lib/types";
import {
  Activity,
  ArrowUpRight,
  LayoutDashboard,
  LogOut,
  ScrollText,
  Shield,
  SlidersHorizontal,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const nav = [
  { path: "/", label: "Overview", icon: LayoutDashboard, exact: true },
  { path: "/admins", label: "Admins", icon: Shield },
  { path: "/audit", label: "Audit", icon: ScrollText },
  { path: "/platform", label: "Platform", icon: SlidersHorizontal },
  { path: "/health", label: "Health", icon: Activity },
] as const;

export function formatWhen(iso: string) {
  const [date, time = ""] = iso.split("T");
  return time ? `${date} ${time.slice(0, 5)}` : iso;
}

export function actorName(users: User[], row: AuditLog) {
  if (row.actorId === "system") return "System";
  const user = users.find((u) => u.id === row.actorId);
  return user ? `${user.name} · ${user.phone}` : row.actorId;
}

export function PageIntro({ title, lede }: { title: string; lede: string }) {
  return (
    <div>
      <h1 className="font-display text-[1.65rem] font-semibold tracking-tight text-ink">
        {title}
      </h1>
      <p className="mt-1 max-w-2xl text-[14px] leading-relaxed text-ink-soft">{lede}</p>
    </div>
  );
}

export function SuperShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const session = useAppStore((s) => s.session);
  const me = useAppStore((s) => s.users.find((u) => u.id === s.session?.userId));
  const logout = useAppStore((s) => s.logout);

  return (
    <div className="relative min-h-screen">
      <div className="atmosphere">
        <div className="orb orb-a" />
        <div className="orb orb-b" />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 pt-[max(12px,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6">
        <header className="glass-nav sticky top-[max(12px,env(safe-area-inset-top))] z-30 rounded-[28px] px-4 py-3 sm:px-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="font-display text-[17px] font-semibold tracking-tight text-ink">
                DoingPay Super Admin
              </p>
              <p className="text-[10px] uppercase tracking-[0.16em] text-ink-faint">
                {me ? `${me.name} · ${session?.phone ?? ""}` : "Control plane"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={portalHref("admin", "/", { absolute: true })}
                className="ios-press inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3.5 py-2 text-[12px] font-semibold text-accent"
              >
                Ops console
                <ArrowUpRight size={14} />
              </a>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  logout();
                  window.location.href = wwwHref("/auth");
                }}
              >
                <LogOut size={14} />
                Log out
              </Button>
            </div>
          </div>
        </header>

        <nav className="glass-card mt-3 flex gap-1 overflow-x-auto rounded-full p-1.5">
          {nav.map((item) => {
            const href = portalHref("super", item.path);
            const active = matchPortalPath(pathname, "super", item.path);
            const Icon = item.icon;
            return (
              <Link
                key={item.path}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "ios-press inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-[12px] font-semibold",
                  active ? "bg-accent text-white" : "text-ink-soft hover:bg-white/70 hover:text-ink",
                )}
              >
                <Icon size={15} strokeWidth={active ? 2.4 : 2} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <main className="mt-5">{children}</main>
      </div>
    </div>
  );
}
