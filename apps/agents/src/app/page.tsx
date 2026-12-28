"use client";

import {
  AgentPage,
  StatusBadge,
  formatInr,
  formatUsdt,
  formatWhen,
} from "@/components/agent/AgentShell";
import { apiGet } from "@/lib/api/client";
import { BRAND } from "@/lib/brand";
import { portalHref } from "@/lib/portals";
import { useAppStore } from "@/lib/store";
import type { Role, User } from "@/lib/types";
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Megaphone,
  MessageSquare,
  Users,
} from "lucide-react";
import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

const AGENT_MARK = "/brand/agent-mark.svg";

type HomeSummary = {
  rate: number;
  agent: { name: string; username: string; status: string };
  counts: {
    open: number;
    paid: number;
    completed: number;
    cancelled: number;
    disputed: number;
    members: number;
    liveAds: number;
    ads: number;
  };
  today: {
    completed: number;
    opened: number;
    volumeUsdt: number;
    volumeInr: number;
  };
  allTime: {
    completed: number;
    volumeUsdt: number;
    volumeInr: number;
    orders: number;
  };
  recent: {
    id: string;
    amountUsdt: number;
    amountInr: number;
    status: string;
    createdAt: string;
  }[];
};

function PublishNotice({ onNotice }: { onNotice: (msg: string) => void }) {
  const searchParams = useSearchParams();
  useEffect(() => {
    if (searchParams.get("ad") === "live") {
      onNotice("Ad is live");
      window.history.replaceState({}, "", portalHref("agent", "/"));
    } else if (searchParams.get("ad") === "paused") {
      onNotice("Ad saved as paused");
      window.history.replaceState({}, "", portalHref("agent", "/"));
    }
  }, [searchParams, onNotice]);
  return null;
}

export default function AgentDashboardPage() {
  const session = useAppStore((s) => s.session);
  const replaceUsers = useAppStore((s) => s.replaceUsers);
  const upsertUser = useAppStore((s) => s.upsertUser);
  const me = useAppStore(
    (s) => s.users.find((u) => u.id === s.session?.userId) ?? null,
  );
  const [summary, setSummary] = useState<HomeSummary | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const onNotice = useCallback((msg: string) => setNotice(msg), []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setError("");
      const [meRes, homeRes, usersRes] = await Promise.all([
        apiGet<{
          id: string;
          phone: string;
          name: string;
          username?: string;
          role: Role;
          inviteCode: string;
        }>("/api/auth/me"),
        apiGet<HomeSummary>("/api/agent/home"),
        apiGet<{ users: User[] }>("/api/agent/users"),
      ]);
      if (cancelled) return;

      if (meRes.ok && meRes.data.role === "agent") {
        upsertUser({
          id: meRes.data.id,
          phone: meRes.data.phone || "",
          password: "",
          name: meRes.data.name,
          username: meRes.data.username,
          role: "agent",
          inviteCode: meRes.data.inviteCode,
          balanceUsdt: 0,
          balanceInr: 0,
          status: "active",
          createdAt: new Date().toISOString(),
          avatarUrl: AGENT_MARK,
        });
      }

      if (homeRes.ok) {
        setSummary(homeRes.data);
      } else {
        setError(homeRes.error);
      }

      if (usersRes.ok) {
        const self = useAppStore
          .getState()
          .users.find((u) => u.id === session?.userId && u.role === "agent");
        replaceUsers(
          self ? [self, ...usersRes.data.users] : usersRes.data.users,
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [session?.userId, replaceUsers, upsertUser]);

  const c = summary?.counts;
  const todayLabel = new Date().toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

  return (
    <AgentPage title="Home">
      <Suspense fallback={null}>
        <PublishNotice onNotice={onNotice} />
      </Suspense>

      <div className="space-y-3.5">
        {error ? (
          <p className="rounded-xl bg-danger-soft px-3 py-2 text-[12px] font-medium text-danger">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p className="rounded-xl border border-line bg-bg-elevated px-3 py-2 text-[12px] font-semibold text-ink">
            {notice}
          </p>
        ) : null}

        {/* Brand / desk poster */}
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
              src={AGENT_MARK}
              alt=""
              width={40}
              height={40}
              className="h-10 w-10 shrink-0 rounded-xl"
            />
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-accent">
                Agent desk
              </p>
              <h2 className="mt-1 font-display text-[1.25rem] font-semibold leading-tight tracking-tight">
                {summary?.agent.name || me?.name || "Agent"}
              </h2>
              <p className="mt-1 text-[12px] leading-relaxed text-white/60">
                {me?.username || summary?.agent.username
                  ? `@${me?.username || summary?.agent.username}`
                  : BRAND.tagline}
              </p>
            </div>
          </div>
          <div className="relative mt-4 flex flex-wrap gap-2">
            <Link
              href={portalHref("agent", "/orders")}
              className="ios-press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-accent px-3.5 text-[12px] font-semibold text-navy"
            >
              Orders <ArrowRight size={13} />
            </Link>
            <Link
              href={portalHref("agent", "/ad")}
              className="ios-press inline-flex min-h-11 items-center rounded-full border border-white/20 px-3.5 text-[12px] font-semibold text-white/90"
            >
              My ads
            </Link>
          </div>
        </section>

        {/* Rate */}
        <section className="flex items-end justify-between gap-3 rounded-[14px] border border-line bg-bg-elevated px-4 py-3.5">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
              Platform rate
            </p>
            <p className="mt-1 text-[11px] text-ink-soft">1 USDT · {todayLabel}</p>
          </div>
          <p className="font-display text-[1.65rem] font-semibold tabular-nums leading-none tracking-tight text-ink">
            {summary?.rate ? formatInr(summary.rate) : "—"}
          </p>
        </section>

        {/* Snapshot */}
        <section className="grid grid-cols-2 gap-2.5">
          <Link
            href={portalHref("agent", "/orders")}
            className="ios-press rounded-[14px] border border-line bg-bg-elevated px-3.5 py-3"
          >
            <p className="text-[10px] font-medium text-ink-faint">Open chats</p>
            <p className="mt-1.5 font-display text-[1.15rem] font-semibold tabular-nums tracking-tight text-ink">
              {c?.open ?? "—"}
            </p>
            <p className="mt-1 text-[10px] text-ink-faint">
              {(c?.paid ?? 0) > 0
                ? `${c!.paid} awaiting confirm`
                : (c?.open ?? 0) > 0
                  ? `${c!.open} open now`
                  : "All clear"}
            </p>
          </Link>
          <div className="rounded-[14px] border border-line bg-bg-elevated px-3.5 py-3">
            <p className="flex items-center gap-1 text-[10px] font-medium text-ink-faint">
              <CheckCircle2 size={11} />
              Completed
            </p>
            <p className="mt-1.5 font-display text-[1.15rem] font-semibold tabular-nums tracking-tight text-ink">
              {c?.completed ?? "—"}
            </p>
            <p className="mt-1 text-[10px] text-ink-faint">
              {formatUsdt(summary?.allTime.volumeUsdt ?? 0)} settled
            </p>
          </div>
        </section>

        {/* Activity */}
        <section className="rounded-[14px] border border-line bg-bg-elevated px-3.5 py-3">
          <p className="text-[12px] font-semibold text-ink">Desk analytics</p>

          <p className="mt-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
            Today
          </p>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            <Insight
              label="Done"
              value={String(summary?.today.completed ?? 0)}
            />
            <Insight
              label="Volume"
              value={formatUsdt(summary?.today.volumeUsdt ?? 0)}
            />
            <Insight
              label="INR"
              value={
                (summary?.today.volumeInr ?? 0) > 0
                  ? formatInr(summary!.today.volumeInr)
                  : "—"
              }
            />
          </div>

          <div className="my-3 border-t border-line" />

          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
            All time
          </p>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            <Insight
              label="Orders"
              value={String(summary?.allTime.orders ?? 0)}
            />
            <Insight
              label="Volume"
              value={formatUsdt(summary?.allTime.volumeUsdt ?? 0)}
            />
            <Insight
              label="INR"
              value={
                (summary?.allTime.volumeInr ?? 0) > 0
                  ? formatInr(summary!.allTime.volumeInr)
                  : "—"
              }
            />
          </div>
          {summary ? (
            <p className="mt-2.5 text-[10px] tabular-nums text-ink-faint">
              Cancelled {summary.counts.cancelled} · Disputed{" "}
              {summary.counts.disputed} · Opened today {summary.today.opened}
            </p>
          ) : (
            <p className="mt-2.5 text-[10px] text-ink-faint">Loading…</p>
          )}
        </section>

        {/* Shortcuts */}
        <div className="space-y-2">
          <Link
            href={portalHref("agent", "/ad")}
            className="ios-press flex items-center justify-between rounded-[14px] border border-line bg-bg-elevated px-3.5 py-3"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <Megaphone size={16} />
              </span>
              <div className="min-w-0">
                <p className="font-display text-[14px] font-semibold tracking-tight text-ink">
                  My ads
                </p>
                <p className="mt-0.5 truncate text-[11px] text-ink-soft">
                  {(c?.liveAds ?? 0) > 0
                    ? `${c!.liveAds} live`
                    : c?.ads
                      ? "Paused — publish to go live"
                      : "Create your first offer"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {(c?.liveAds ?? 0) > 0 ? (
                <span className="rounded-md bg-accent-soft px-1.5 py-0.5 text-[10px] font-semibold text-accent">
                  Live
                </span>
              ) : null}
              <ChevronRight size={15} className="text-ink-faint" />
            </div>
          </Link>

          <Link
            href={portalHref("agent", "/orders")}
            className="ios-press flex items-center justify-between rounded-[14px] border border-line bg-bg-elevated px-3.5 py-3"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <MessageSquare size={16} />
              </span>
              <div className="min-w-0">
                <p className="font-display text-[14px] font-semibold tracking-tight text-ink">
                  Orders
                </p>
                <p className="mt-0.5 text-[11px] text-ink-soft">
                  {(c?.open ?? 0) === 0
                    ? "No open chats"
                    : `${c!.open} need attention`}
                </p>
              </div>
            </div>
            <ChevronRight size={15} className="text-ink-faint" />
          </Link>

          <Link
            href={portalHref("agent", "/users")}
            className="ios-press flex items-center justify-between rounded-[14px] border border-line bg-bg-elevated px-3.5 py-3"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <Users size={16} />
              </span>
              <div className="min-w-0">
                <p className="font-display text-[14px] font-semibold tracking-tight text-ink">
                  Members
                </p>
                <p className="mt-0.5 text-[11px] text-ink-soft">
                  {c?.members ?? 0} under your desk
                </p>
              </div>
            </div>
            <ChevronRight size={15} className="text-ink-faint" />
          </Link>
        </div>

        {/* Recent */}
        <section>
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-[13px] font-semibold text-ink">Recent orders</p>
            <Link
              href={portalHref("agent", "/orders")}
              className="text-[12px] font-semibold text-accent"
            >
              All orders
            </Link>
          </div>
          <div className="rounded-[14px] border border-line bg-bg-elevated px-3.5">
            {!summary ? (
              <p className="py-6 text-center text-[12px] text-ink-faint">
                Loading…
              </p>
            ) : summary.recent.length === 0 ? (
              <div className="flex flex-col items-center px-2 py-8 text-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <MessageSquare size={16} />
                </span>
                <p className="mt-2.5 text-[13px] font-semibold text-ink">
                  No orders yet
                </p>
                <p className="mt-1 max-w-[16rem] text-[11px] text-ink-faint">
                  Publish an ad so members can start a sell chat.
                </p>
              </div>
            ) : (
              <ul>
                {summary.recent.map((row, index) => (
                  <li
                    key={row.id}
                    className={
                      index > 0 ? "border-t border-line py-2.5" : "py-2.5"
                    }
                  >
                    <Link
                      href={portalHref("agent", `/orders/${row.id}`)}
                      className="flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-[13px] font-semibold text-ink">
                            Sell
                          </p>
                          <StatusBadge status={row.status} />
                        </div>
                        <p className="text-[11px] text-ink-faint">
                          {formatWhen(row.createdAt)}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-[13px] font-semibold tabular-nums text-ink">
                          {formatUsdt(row.amountUsdt)}
                        </p>
                        <p className="text-[10px] tabular-nums text-ink-faint">
                          {formatInr(row.amountInr)}
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <p className="pb-1 text-center text-[10px] leading-relaxed text-ink-faint">
          {BRAND.name} · Agent desk
        </p>
      </div>
    </AgentPage>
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
