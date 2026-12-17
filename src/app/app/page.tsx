"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { UserShell } from "@/components/user/UserShell";
import { StatPill } from "@/components/ui/Card";
import { formatInr, formatUsdt } from "@/lib/format";
import { useAppStore } from "@/lib/store";
import { ArrowRight, BookOpen, ChevronRight, Users } from "lucide-react";
import Link from "next/link";

export default function HomePage() {
  return (
    <RequireAuth roles={["user", "admin", "superadmin"]}>
      <HomeInner />
    </RequireAuth>
  );
}

function HomeInner() {
  const settings = useAppStore((s) => s.settings);
  const user = useAppStore(
    (s) => s.users.find((u) => u.id === s.session?.userId) ?? null,
  );

  if (!user) {
    return (
      <UserShell title="DoingPay">
        <p className="text-[13px] text-ink-soft">Account not found.</p>
      </UserShell>
    );
  }

  const first = user.name.split(" ")[0] || "there";
  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <UserShell
      title="DoingPay"
      right={
        <div className="rounded-full bg-accent-soft px-3 py-1 text-right">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-accent">
            USDT
          </p>
          <p className="font-display text-[13px] font-semibold tabular-nums text-ink">
            {user.balanceUsdt.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
          </p>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="rise">
          <p className="font-display text-[1.65rem] font-semibold leading-tight tracking-tight text-ink">
            {hello}, {first}
          </p>
          <p className="mt-1 text-[13px] text-ink-soft">
            Wallet {formatUsdt(user.balanceUsdt)} · {formatInr(user.balanceInr)}
          </p>
        </div>

        <div className="rise rise-d1 grid grid-cols-2 gap-3">
          <StatPill
            label="USDT rate"
            value={formatInr(settings.usdtInrRate)}
            tone="accent"
          />
          <StatPill label="INR order ratio" value={`${settings.inrOrderRatio}×`} />
        </div>

        <Link
          href="/app/team"
          className="ios-press glass-card rise rise-d2 flex items-center gap-3 rounded-[22px] p-4"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent text-white">
            <Users size={20} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-accent">
              Invite & earn
            </span>
            <span className="mt-0.5 block font-display text-[16px] font-semibold tracking-tight text-ink">
              {settings.teamCommissionPercent}% team commission
            </span>
            <span className="mt-0.5 block text-[12px] text-ink-soft">
              Share your code and open the team desk.
            </span>
          </span>
          <ChevronRight className="shrink-0 text-ink-faint" size={18} />
        </Link>

        <Link
          href="/app/deposit"
          className="ios-press rise rise-d3 block rounded-[28px] bg-ink p-5 text-white shadow-[0_16px_40px_-20px_rgba(10,10,10,0.55)]"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/55">
            Deposit USDT
          </p>
          <p className="font-display mt-2 text-[1.75rem] font-semibold leading-none tracking-tight">
            Add funds
          </p>
          <p className="mt-2 max-w-[16rem] text-[13px] leading-relaxed text-white/70">
            TRC20 or BEP20. Minimum {settings.minUsdtDeposit} USDT. Approval credits your wallet.
          </p>
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-ink">
            Deposit now <ArrowRight size={14} />
          </span>
        </Link>

        <section className="glass-card rise rise-d4 rounded-[22px] p-4">
          <div className="flex items-center gap-2">
            <BookOpen size={16} className="text-accent" />
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
              Tutorial
            </p>
          </div>
          <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">
            Deposit USDT, wait for approval, then sell to INR at the live rate. Invite your team to earn commission on their deposits.
          </p>
          <ol className="mt-3 space-y-2.5">
            {[
              "Send USDT on TRC20 or BEP20 and submit the amount.",
              "Sell approved USDT. INR is paid to your saved bank.",
              `Share invite code ${user.inviteCode}. Commission is ${settings.teamCommissionPercent}%.`,
            ].map((step, index) => (
              <li key={step} className="flex gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[11px] font-semibold text-accent">
                  {index + 1}
                </span>
                <span className="pt-0.5 text-[13px] leading-snug text-ink">{step}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </UserShell>
  );
}
