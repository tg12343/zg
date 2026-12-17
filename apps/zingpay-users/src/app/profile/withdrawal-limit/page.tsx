"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { BackLink } from "@/components/user/BackLink";
import { UserShell } from "@/components/user/UserShell";
import { apiGet } from "@/lib/api/client";
import { formatUsdt } from "@/lib/format";
import { useAppStore } from "@/lib/store";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { portalHref } from "@/lib/portals";

export default function WithdrawalLimitPage() {
  return (
    <RequireAuth roles={["user", "agent", "superadmin"]}>
      <WithdrawalLimitInner />
    </RequireAuth>
  );
}

function WithdrawalLimitInner() {
  const upsertUser = useAppStore((s) => s.upsertUser);
  const user = useAppStore(
    (s) => s.users.find((u) => u.id === s.session?.userId) ?? null,
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const me = await apiGet<{
        id: string;
        balanceUsdt: number;
        withdrawalLimitUsdt?: number | null;
      }>("/api/auth/me");
      if (cancelled || !me.ok) return;
      const prev = useAppStore
        .getState()
        .users.find((u) => u.id === me.data.id);
      if (!prev) return;
      upsertUser({
        ...prev,
        balanceUsdt: Number(me.data.balanceUsdt) || 0,
        withdrawalLimitUsdt:
          me.data.withdrawalLimitUsdt == null
            ? undefined
            : Number(me.data.withdrawalLimitUsdt),
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [upsertUser]);

  if (!user) {
    return (
      <UserShell title="Withdrawal limit">
        <p className="text-[13px] text-ink-soft">Account not found.</p>
      </UserShell>
    );
  }

  const limit = user.withdrawalLimitUsdt;

  return (
    <UserShell title="Withdrawal limit">
      <BackLink href={portalHref("app", "/profile")} label="Profile" />
      <div className="space-y-4">
        <section className="glass-card rounded-[18px] p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
            Personal cap
          </p>
          <p className="font-display mt-2 text-[2rem] font-semibold leading-none tracking-tight text-ink">
            {limit ? formatUsdt(limit) : "Standard"}
          </p>
          <p className="mt-3 text-[13px] leading-relaxed text-ink-soft">
            {limit
              ? "Sell orders above this amount stay blocked on your account until the desk raises the cap."
              : "No personal cap is set. Sells follow the platform minimum and your available USDT."}
          </p>
        </section>

        <section className="glass-card rounded-[18px] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
            Wallet
          </p>
          <p className="mt-1 font-display text-xl font-semibold tracking-tight text-ink">
            {formatUsdt(user.balanceUsdt)}
          </p>
          <p className="mt-1 text-[12px] text-ink-faint">Available USDT balance</p>
        </section>

        <Link
          href={portalHref("app", "/profile/support")}
          className="ios-press glass-card flex items-center justify-between rounded-[18px] px-4 py-3.5"
        >
          <span>
            <span className="block text-[14px] font-semibold text-ink">Request a higher limit</span>
            <span className="mt-0.5 block text-[12px] text-ink-soft">Message support</span>
          </span>
          <ChevronRight size={16} className="text-ink-faint" />
        </Link>
      </div>
    </UserShell>
  );
}
