"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { UserShell } from "@/components/user/UserShell";
import { Button } from "@/components/ui/Button";
import { StatPill } from "@/components/ui/Card";
import { apiGet } from "@/lib/api/client";
import { cn } from "@/lib/cn";
import { formatUsdt, prettyPhone } from "@/lib/format";
import { methodSummary } from "@/lib/payments";
import { portalHref } from "@/lib/portals";
import { useAppStore } from "@/lib/store";
import {
  ChevronRight,
  Download,
  Headphones,
  Gauge,
  Globe,
  History,
  KeyRound,
  Landmark,
  LogOut,
  Shield,
  UserPen,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ComponentType } from "react";

export default function ProfilePage() {
  return (
    <RequireAuth roles={["user", "agent", "superadmin"]}>
      <ProfileInner />
    </RequireAuth>
  );
}

function ProfileInner() {
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const upsertUser = useAppStore((s) => s.upsertUser);
  const logout = useAppStore((s) => s.logout);
  const user = useAppStore(
    (s) => s.users.find((u) => u.id === s.session?.userId) ?? null,
  );
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [settingsRes, meRes] = await Promise.all([
        apiGet<{
          settings: {
            apkUrl?: string;
            supportTelegram?: string;
            supportWhatsapp?: string;
          };
        }>("/api/settings"),
        apiGet<{
          id: string;
          paymentMethods?: NonNullable<typeof user>["paymentMethods"];
          bank?: NonNullable<typeof user>["bank"];
          avatarUrl?: string;
          balanceUsdt: number;
          balanceInr: number;
          hasMpin?: boolean;
        }>("/api/auth/me"),
      ]);
      if (cancelled) return;
      if (settingsRes.ok) {
        updateSettings({
          apkUrl: String(settingsRes.data.settings.apkUrl || ""),
          supportTelegram: String(
            settingsRes.data.settings.supportTelegram || "",
          ),
          supportWhatsapp: String(
            settingsRes.data.settings.supportWhatsapp || "",
          ),
        });
      }
      if (meRes.ok) {
        const prev = useAppStore
          .getState()
          .users.find((u) => u.id === meRes.data.id);
        if (prev) {
          upsertUser({
            ...prev,
            paymentMethods: meRes.data.paymentMethods || prev.paymentMethods || [],
            bank: meRes.data.bank || prev.bank,
            avatarUrl: meRes.data.avatarUrl || prev.avatarUrl,
            balanceUsdt: Number(meRes.data.balanceUsdt) || prev.balanceUsdt,
            balanceInr: Number(meRes.data.balanceInr) || prev.balanceInr,
            mpin: meRes.data.hasMpin ? "****" : undefined,
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // Intentionally once on mount — live hydrate from Supabase.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [updateSettings, upsertUser]);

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

  const initial = (user.name.trim()[0] || "Z").toUpperCase();
  const paymentHint = user.paymentMethods?.length
    ? methodSummary(user.paymentMethods[0])
    : user.bank
      ? user.bank.bankName
      : "Add a receiving option";

  const rows: {
    href?: string;
    label: string;
    hint: string;
    icon: ComponentType<{ size?: number }>;
    onClick?: () => void;
  }[] = [
    {
      href: portalHref("app", "/profile/edit-profile"),
      label: "Edit profile",
      hint: "Photo and account details",
      icon: UserPen,
    },
    {
      href: portalHref("app", "/profile/order-history"),
      label: "Order history",
      hint: "USDT sold and INR received",
      icon: History,
    },
    {
      href: portalHref("app", "/profile/payment-method"),
      label: "Payment methods",
      hint: paymentHint,
      icon: Landmark,
    },
    {
      href: portalHref("app", "/profile/withdrawal-limit"),
      label: "Withdrawal limit",
      hint: "Sell cap on this account",
      icon: Gauge,
    },
    {
      href: portalHref("app", "/profile/mpin"),
      label: "MPIN",
      hint: user.mpin ? "Change 4-digit MPIN" : "Set a 4-digit MPIN",
      icon: KeyRound,
    },
    {
      href: portalHref("app", "/profile/languages"),
      label: "Language",
      hint: "English or हिन्दी",
      icon: Globe,
    },
    {
      href: portalHref("app", "/profile/support"),
      label: "Support",
      hint: "WhatsApp or Telegram",
      icon: Headphones,
    },
    {
      label: "APK guide",
      hint: "Play Protect off, install, on",
      icon: Download,
      onClick: () => setGuideOpen(true),
    },
  ];

  return (
    <UserShell title="Profile">
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          {user.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.avatarUrl}
              alt=""
              className="h-14 w-14 rounded-full object-cover"
            />
          ) : (
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accent-soft font-display text-xl font-semibold text-accent">
              {initial}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate font-display text-xl font-semibold tracking-tight text-ink">
              {user.name}
            </p>
            <p className="text-[13px] text-ink-soft">{prettyPhone(user.phone)}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <StatPill
            label="USDT balance"
            value={formatUsdt(user.balanceUsdt)}
            tone="accent"
          />
          <StatPill label="Invite code" value={user.inviteCode} />
        </div>

        {settings.apkUrl ? (
          <Button
            type="button"
            variant="secondary"
            className="h-12 w-full text-[14px]"
            onClick={() => {
              window.location.href = settings.apkUrl;
            }}
          >
            <Download size={16} /> Download APK
          </Button>
        ) : null}

        <div className="rounded-[18px] border border-line bg-bg-elevated px-3 py-1">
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
                  <span className="block text-[14px] font-semibold text-ink">
                    {row.label}
                  </span>
                  <span className="block truncate text-[12px] text-ink-faint">
                    {row.hint}
                  </span>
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
              <button
                key={row.label}
                type="button"
                onClick={row.onClick}
                className={className}
              >
                {body}
              </button>
            );
          })}
        </div>

        {user.role === "agent" ? (
          <a
            href={portalHref("agent", "/", { absolute: true })}
            className="ios-press flex items-center gap-3 rounded-2xl bg-ink px-4 py-3.5 text-white"
          >
            <Shield size={18} />
            <span className="flex-1 text-[14px] font-semibold">Agent desk</span>
            <ChevronRight size={16} />
          </a>
        ) : null}
        {user.role === "superadmin" ? (
          <a
            href={portalHref("admin", "/", { absolute: true })}
            className="ios-press flex items-center gap-3 rounded-2xl bg-ink px-4 py-3.5 text-white"
          >
            <Shield size={18} />
            <span className="flex-1 text-[14px] font-semibold">
              Super Admin desk
            </span>
            <ChevronRight size={16} />
          </a>
        ) : null}

        <Button
          type="button"
          variant="danger"
          className="h-12 w-full text-[14px]"
          onClick={() => {
            void logout().finally(() => {
              window.location.href = portalHref("app", "/auth", {
                absolute: true,
              });
            });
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
            className="w-full max-w-lg rounded-2xl border border-line bg-bg-elevated p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-black/10" />
            <p
              id="apk-guide-title"
              className="font-display text-xl font-semibold tracking-tight text-ink"
            >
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
                  body: "Download ZingPay, open the file, and allow install from this source if Android asks.",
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
                    <span className="block text-[14px] font-semibold text-ink">
                      {step.title}
                    </span>
                    <span className="mt-0.5 block text-[12px] leading-relaxed text-ink-soft">
                      {step.body}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setGuideOpen(false)}
              >
                Close
              </Button>
              {settings.apkUrl ? (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    window.location.href = settings.apkUrl;
                  }}
                >
                  <Download size={15} /> Download
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </UserShell>
  );
}
