"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { UserShell } from "@/components/user/UserShell";
import { Button } from "@/components/ui/Button";
import { StatPill } from "@/components/ui/Card";
import { cn } from "@/lib/cn";
import { formatInr, formatUsdt, prettyPhone } from "@/lib/format";
import { portalHref, wwwHref } from "@/lib/portals";
import { useAppStore } from "@/lib/store";
import {
  BookOpen,
  ChevronRight,
  Download,
  Gauge,
  Headphones,
  History,
  KeyRound,
  Landmark,
  Languages,
  LogOut,
  Shield,
  UserPen,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ComponentType } from "react";

export default function ProfilePage() {
  return (
    <RequireAuth roles={["user", "admin", "superadmin"]}>
      <ProfileInner />
    </RequireAuth>
  );
}

function ProfileInner() {
  const settings = useAppStore((s) => s.settings);
  const logout = useAppStore((s) => s.logout);
  const user = useAppStore(
    (s) => s.users.find((u) => u.id === s.session?.userId) ?? null,
  );
  const [guideOpen, setGuideOpen] = useState(false);
  const [langLabel, setLangLabel] = useState("English");

  useEffect(() => {
    setLangLabel(localStorage.getItem("doingpay-lang") === "hi" ? "हिन्दी" : "English");
  }, []);

  useEffect(() => {
    if (!guideOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setGuideOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [guideOpen]);

  if (!user) {
    return (
      <UserShell title="Profile">
        <p className="text-[13px] text-ink-soft">Account not found.</p>
      </UserShell>
    );
  }

  const initial = (user.name.trim()[0] || "D").toUpperCase();
  const rows: {
    href?: string;
    label: string;
    hint: string;
    icon: ComponentType<{ size?: number }>;
    onClick?: () => void;
  }[] = [
    {
      href: "/app/profile/edit-profile",
      label: "Edit profile",
      hint: "Name and email",
      icon: UserPen,
    },
    {
      href: "/app/profile/order-history",
      label: "Order history",
      hint: "Deposits and sells",
      icon: History,
    },
    {
      href: "/app/profile/payment-method",
      label: "Payment method",
      hint: user.bank ? user.bank.bankName : "Add a bank account",
      icon: Landmark,
    },
    {
      href: "/app/profile/mpin",
      label: "MPIN",
      hint: user.mpin ? "MPIN is set" : "Set a 4-digit MPIN",
      icon: KeyRound,
    },
    {
      href: "/app/profile/languages",
      label: "Languages",
      hint: langLabel,
      icon: Languages,
    },
    {
      href: "/app/team",
      label: "Invite",
      hint: user.inviteCode,
      icon: Users,
    },
    {
      href: "/app/profile/withdrawal-limit",
      label: "Withdrawal limit",
      hint: user.withdrawalLimitUsdt
        ? formatUsdt(user.withdrawalLimitUsdt)
        : "View your cap",
      icon: Gauge,
    },
    {
      href: "/app/profile/support",
      label: "Support",
      hint: "Message the desk",
      icon: Headphones,
    },
    {
      label: "APK guide",
      hint: "Play Protect off, install, on",
      icon: BookOpen,
      onClick: () => setGuideOpen(true),
    },
  ];

  return (
    <UserShell title="Profile">
      <div className="space-y-4">
        <div className="rise flex items-center gap-3">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accent-soft font-display text-xl font-semibold text-accent">
            {initial}
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-xl font-semibold tracking-tight text-ink">
              {user.name}
            </p>
            <p className="text-[13px] text-ink-soft">{prettyPhone(user.phone)}</p>
          </div>
        </div>

        <div className="rise rise-d1 grid grid-cols-2 gap-3">
          <StatPill label="USDT balance" value={formatUsdt(user.balanceUsdt)} tone="accent" />
          <StatPill label="INR balance" value={formatInr(user.balanceInr)} />
        </div>

        <Button
          type="button"
          variant="secondary"
          className="rise rise-d2 h-12 w-full text-[14px]"
          onClick={() => {
            window.location.href = settings.apkUrl;
          }}
        >
          <Download size={16} /> Download APK
        </Button>

        <div className="glass-card rise rise-d3 rounded-[22px] px-3 py-1">
          {rows.map((row, index) => {
            const Icon = row.icon;
            const className = cn(
              "ios-press flex w-full items-center gap-3 py-3 text-left",
              index > 0 && "border-t border-line",
            );
            const body = (
              <>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                  <Icon size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold text-ink">{row.label}</span>
                  <span className="block truncate text-[12px] text-ink-faint">{row.hint}</span>
                </span>
                <ChevronRight size={16} className="shrink-0 text-ink-faint" />
              </>
            );
            if (row.href) {
              return (
                <Link key={row.label} href={row.href} className={className}>
                  {body}
                </Link>
              );
            }
            return (
              <button key={row.label} type="button" onClick={row.onClick} className={className}>
                {body}
              </button>
            );
          })}
        </div>

        {user.role === "admin" ? (
          <a
            href={portalHref("admin", "/", { absolute: true })}
            className="ios-press flex items-center gap-3 rounded-[22px] bg-ink px-4 py-3.5 text-white"
          >
            <Shield size={18} />
            <span className="flex-1 text-[14px] font-semibold">Admin desk</span>
            <ChevronRight size={16} />
          </a>
        ) : null}
        {user.role === "superadmin" ? (
          <a
            href={portalHref("super", "/", { absolute: true })}
            className="ios-press flex items-center gap-3 rounded-[22px] bg-ink px-4 py-3.5 text-white"
          >
            <Shield size={18} />
            <span className="flex-1 text-[14px] font-semibold">Super Admin desk</span>
            <ChevronRight size={16} />
          </a>
        ) : null}

        <Button
          type="button"
          variant="danger"
          className="h-12 w-full text-[14px]"
          onClick={() => {
            logout();
            window.location.href = wwwHref("/auth");
          }}
        >
          <LogOut size={16} /> Log out
        </Button>
      </div>

      {guideOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 px-3 pb-[max(12px,env(safe-area-inset-bottom))]"
          onClick={() => setGuideOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="apk-guide-title"
            className="glass-card w-full max-w-lg rounded-[28px] p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-black/10" />
            <p id="apk-guide-title" className="font-display text-xl font-semibold tracking-tight text-ink">
              APK guide
            </p>
            <p className="mt-1 text-[13px] text-ink-soft">
              Install the Android app, then turn protection back on.
            </p>
            <ol className="mt-4 space-y-3">
              {[
                {
                  title: "Turn Play Protect off",
                  body: "Play Store → profile → Play Protect → settings. Switch off “Scan apps with Play Protect”.",
                },
                {
                  title: "Install the APK",
                  body: "Download DoingPay, open the file, and allow install from this source if Android asks.",
                },
                {
                  title: "Turn Play Protect on",
                  body: "After the app opens, return to Play Protect and switch scanning back on.",
                },
              ].map((step, index) => (
                <li key={step.title} className="flex gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[12px] font-semibold text-accent">
                    {index + 1}
                  </span>
                  <span>
                    <span className="block text-[14px] font-semibold text-ink">{step.title}</span>
                    <span className="mt-0.5 block text-[12px] leading-relaxed text-ink-soft">
                      {step.body}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button type="button" variant="ghost" onClick={() => setGuideOpen(false)}>
                Close
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  window.location.href = settings.apkUrl;
                }}
              >
                <Download size={15} /> Download
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </UserShell>
  );
}
