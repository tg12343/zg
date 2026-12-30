"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import {
  ContestBanner,
  ContestPopup,
  useWeeklyContest,
} from "@/components/user/PromoContest";
import { UserShell } from "@/components/user/UserShell";
import { apiGet } from "@/lib/api/client";
import { BRAND } from "@/lib/brand";
import { formatInr, formatUsdt, formatWhen } from "@/lib/format";
import { portalHref } from "@/lib/portals";
import { useAppStore } from "@/lib/store";
import {
  ArrowRight,
  History,
  LogIn,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

type HistoryRow = {
  id: string;
  kind: "Deposit" | "Sell";
  title: string;
  amount: string;
  received?: string;
  status: string;
  when: string;
  href?: string;
};

type ActivityBlock = {
  volumeUsdt: number;
  volumeInr: number;
  txnCount: number;
  depositsUsdt: number;
  sellsUsdt: number;
};

type HomeSummary = {
  rate: number;
  balanceUsdt: number;
  balanceInr: number;
  inviteCode: string;
  team: {
    members: number;
    depositedUsdt: number;
    earnedUsdt: number;
    commissionPercent: number;
  };
  today: ActivityBlock;
  allTime: ActivityBlock;
};

export default function HomePage() {
  return (
    <RequireAuth roles={["user", "agent", "superadmin"]}>
      <HomeInner />
    </RequireAuth>
  );
}

function HomeInner() {
  const settings = useAppStore((s) => s.settings);
  const user = useAppStore(
    (s) => s.users.find((u) => u.id === s.session?.userId) ?? null,
  );
  const upsertUser = useAppStore((s) => s.upsertUser);
  const [recent, setRecent] = useState<HistoryRow[]>([]);
  const [summary, setSummary] = useState<HomeSummary | null>(null);
  const [error, setError] = useState("");
  const { contest, popupOpen, dismissPopup } = useWeeklyContest();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [homeRes, depRes, sellRes] = await Promise.all([
        apiGet<HomeSummary>("/api/user/home"),
        apiGet<{
          deposits: {
            id: string;
            amountUsdt: number;
            status: string;
            createdAt: string;
          }[];
        }>("/api/deposits"),
        apiGet<{
          orders: {
            id: string;
            amountUsdt: number;
            amountInr: number;
            status: string;
            agentName?: string;
            createdAt: string;
          }[];
        }>("/api/sell-orders"),
      ]);
      if (cancelled) return;

      if (homeRes.ok) {
        setSummary(homeRes.data);
        setError("");
        const prev = useAppStore
          .getState()
          .users.find((u) => u.id === useAppStore.getState().session?.userId);
        if (prev) {
          upsertUser({
            ...prev,
            balanceUsdt: homeRes.data.balanceUsdt,
            balanceInr: homeRes.data.balanceInr,
            inviteCode: homeRes.data.inviteCode || prev.inviteCode,
          });
        }
      } else {
        setError(homeRes.error);
      }

      const rows: HistoryRow[] = [];
      if (depRes.ok) {
        for (const d of depRes.data.deposits.slice(0, 8)) {
          rows.push({
            id: d.id,
            kind: "Deposit",
            title: "Deposit",
            amount: formatUsdt(d.amountUsdt),
            status: d.status === "approved" ? "credited" : d.status,
            when: d.createdAt,
            href: portalHref("app", `/deposit/${d.id}`),
          });
        }
      }
      if (sellRes.ok) {
        for (const o of sellRes.data.orders.slice(0, 8)) {
          rows.push({
            id: o.id,
            kind: "Sell",
            title: o.agentName || "Sell",
            amount: formatUsdt(o.amountUsdt),
            received: Number.isFinite(o.amountInr)
              ? formatInr(o.amountInr)
              : undefined,
            status: o.status === "completed" ? "filled" : o.status,
            when: o.createdAt,
            href: portalHref("app", `/sell/${o.id}`),
          });
        }
      }
      rows.sort((a, b) => (a.when < b.when ? 1 : -1));
      setRecent(rows.slice(0, 5));
    })();
    return () => {
      cancelled = true;
    };
  }, [upsertUser]);

  if (!user) {
    return (
      <UserShell
        title={BRAND.name}
        right={
          <a
            href={portalHref("app", "/auth", { absolute: true })}
            className="ios-press inline-flex h-9 items-center gap-1.5 rounded-full bg-navy px-3.5 text-[12px] font-semibold text-white"
          >
            <LogIn size={14} /> Login
          </a>
        }
      >
        <p className="text-[13px] text-ink-soft">Loading your account…</p>
      </UserShell>
    );
  }

  const rate = summary?.rate ?? settings.usdtInrRate;
  const balanceUsdt = summary?.balanceUsdt ?? user.balanceUsdt;
  const teamMembers = summary?.team.members ?? 0;
  const teamEarned = summary?.team.earnedUsdt ?? 0;
  const commissionPct =
    summary?.team.commissionPercent ?? settings.teamCommissionPercent;
  const inviteCode = summary?.inviteCode || user.inviteCode;

  const todayLabel = new Date().toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

  return (
    <UserShell title={BRAND.name}>
      {popupOpen && contest ? (
        <ContestPopup contest={contest} onClose={dismissPopup} />
      ) : null}
      <div className="space-y-3.5">
        {contest?.active === false ? null : <ContestBanner contest={contest} />}
        {/* Brand poster */}
        <section className="relative overflow-hidden rounded-[18px] bg-navy px-4 py-5 text-white">
          <div
            className="pointer-events-none absolute -right-8 -top-10 h-36 w-36 rounded-full bg-accent/25 blur-2xl"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute -bottom-12 left-8 h-28 w-28 rounded-full bg-accent/15 blur-2xl"
            aria-hidden
          />
          <div className="relative flex items-start gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/zingpay-z.svg"
              alt=""
              width={40}
              height={40}
              className="h-10 w-10 shrink-0 rounded-xl bg-accent p-1.5"
            />
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-accent">
                {BRAND.accentLabel}
              </p>
              <h2 className="mt-1 font-display text-[1.35rem] font-semibold leading-tight tracking-tight">
                {BRAND.name}
              </h2>
              <p className="mt-1 text-[12px] leading-relaxed text-white/60">
                {BRAND.tagline}. Deposit, settle, and sell with private desk
                chat.
              </p>
            </div>
          </div>
          <div className="relative mt-4 flex flex-wrap gap-2">
            <Link
              href={portalHref("app", "/deposit")}
              className="ios-press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-accent px-4 text-[13px] font-semibold text-navy"
            >
              Deposit <ArrowRight size={13} />
            </Link>
            <Link
              href={portalHref("app", "/sell")}
              className="ios-press inline-flex min-h-11 items-center rounded-full border border-white/20 px-4 text-[13px] font-semibold text-white/90"
            >
              Sell P2P
            </Link>
          </div>
        </section>

        {error ? (
          <p className="rounded-xl bg-danger-soft px-3 py-2 text-[12px] font-medium text-danger">
            {error}
          </p>
        ) : null}

        {/* Rate */}
        <section className="flex items-end justify-between gap-3 rounded-[14px] border border-line bg-bg-elevated px-4 py-3.5">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
              USDT rate
            </p>
            <p className="mt-1 text-[11px] text-ink-soft">1 USDT · {todayLabel}</p>
          </div>
          <p className="font-display text-[1.65rem] font-semibold tabular-nums leading-none tracking-tight text-ink">
            {formatInr(rate)}
          </p>
        </section>

        {/* Wallet + team */}
        <section className="grid grid-cols-2 gap-2.5">
          <div className="rounded-[14px] border border-line bg-bg-elevated px-3.5 py-3">
            <p className="text-[10px] font-medium text-ink-faint">Balance</p>
            <p className="mt-1.5 font-display text-[1.05rem] font-semibold tabular-nums tracking-tight text-ink">
              {formatUsdt(balanceUsdt)}
            </p>
          </div>
          <Link
            href={portalHref("app", "/team")}
            className="ios-press rounded-[14px] border border-line bg-bg-elevated px-3.5 py-3"
          >
            <p className="flex items-center gap-1 text-[10px] font-medium text-ink-faint">
              <Users size={11} />
              Team · {inviteCode}
            </p>
            <p className="mt-1.5 font-display text-[1.05rem] font-semibold tabular-nums tracking-tight text-ink">
              {teamMembers}{" "}
              <span className="text-[11px] font-medium text-ink-faint">
                {teamMembers === 1 ? "member" : "members"}
              </span>
            </p>
            <p className="mt-1 text-[10px] text-ink-faint">
              Earned{" "}
              <span className="font-semibold tabular-nums text-accent">
                {formatUsdt(teamEarned)}
              </span>
            </p>
          </Link>
        </section>

        {/* Activity */}
        <section className="rounded-[14px] border border-line bg-bg-elevated px-3.5 py-3">
          <p className="text-[12px] font-semibold text-ink">Activity</p>

          <p className="mt-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
            Today
          </p>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            <Insight
              label="Volume"
              value={formatUsdt(summary?.today.volumeUsdt ?? 0)}
            />
            <Insight
              label="INR settled"
              value={
                (summary?.today.volumeInr ?? 0) > 0
                  ? formatInr(summary!.today.volumeInr)
                  : "—"
              }
            />
            <Insight
              label="Txns"
              value={String(summary?.today.txnCount ?? 0)}
            />
          </div>

          <div className="my-3 border-t border-line" />

          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
            All time
          </p>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            <Insight
              label="Volume"
              value={formatUsdt(summary?.allTime.volumeUsdt ?? 0)}
            />
            <Insight
              label="INR settled"
              value={
                (summary?.allTime.volumeInr ?? 0) > 0
                  ? formatInr(summary!.allTime.volumeInr)
                  : "—"
              }
            />
            <Insight
              label="Txns"
              value={String(summary?.allTime.txnCount ?? 0)}
            />
          </div>
          {summary ? (
            <p className="mt-2.5 text-[10px] tabular-nums text-ink-faint">
              Deposits {formatUsdt(summary.allTime.depositsUsdt)} · Sells{" "}
              {formatUsdt(summary.allTime.sellsUsdt)}
            </p>
          ) : (
            <p className="mt-2.5 text-[10px] text-ink-faint">Loading…</p>
          )}
        </section>

        {/* Invite */}
        <Link
          href={portalHref("app", "/team")}
          className="ios-press flex items-center gap-3 overflow-hidden rounded-[14px] bg-navy px-3.5 py-3.5 text-white"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-navy">
            <Users size={18} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-white/50">
              Invite & earn
            </span>
            <span className="mt-0.5 block text-[13px] font-semibold leading-snug">
              {commissionPct}% when team deposits approve
            </span>
            <span className="mt-0.5 block text-[11px] text-white/50">
              Code {inviteCode}
            </span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-[11px] font-semibold text-navy">
            Open <ArrowRight size={12} />
          </span>
        </Link>

        {/* History */}
        <section>
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-[13px] font-semibold text-ink">History</p>
            <Link
              href={portalHref("app", "/profile/order-history")}
              className="ios-press inline-flex min-h-11 items-center text-[12px] font-semibold text-accent"
            >
              All orders
            </Link>
          </div>
          <div className="rounded-[14px] border border-line bg-bg-elevated px-3.5">
            {recent.length === 0 ? (
              <div className="flex flex-col items-center px-2 py-8 text-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <History size={16} />
                </span>
                <p className="mt-2.5 text-[13px] font-semibold text-ink">
                  No orders yet
                </p>
                <p className="mt-1 max-w-[16rem] text-[11px] text-ink-faint">
                  Deposits and sells show up here.
                </p>
              </div>
            ) : (
              <ul>
                {recent.map((row, index) => {
                  const inner = (
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-ink">
                          {row.title}
                        </p>
                        <p className="text-[11px] text-ink-faint">
                          {row.amount} · {formatWhen(row.when)}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-[13px] font-semibold tabular-nums text-ink">
                          {row.received || row.amount}
                        </p>
                        <p className="text-[10px] font-medium capitalize text-ink-faint">
                          {row.status}
                        </p>
                      </div>
                    </div>
                  );
                  return (
                    <li
                      key={`${row.kind}-${row.id}`}
                      className={
                        index > 0 ? "border-t border-line py-2.5" : "py-2.5"
                      }
                    >
                      {row.href ? (
                        <Link href={row.href} className="block">
                          {inner}
                        </Link>
                      ) : (
                        inner
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        <p className="pb-1 text-center text-[10px] leading-relaxed text-ink-faint">
          {BRAND.name} · {BRAND.protocol}
        </p>
      </div>
    </UserShell>
  );
}

function Insight({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[10px] bg-black/[0.03] px-2.5 py-2">
      <p className="text-[10px] font-medium text-ink-faint">{label}</p>
      <p className="mt-1 truncate text-[12px] font-semibold tabular-nums text-ink">
        {value}
      </p>
    </div>
  );
}
