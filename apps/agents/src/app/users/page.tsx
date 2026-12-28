"use client";

import {
  AgentPage,
  StatusBadge,
  formatInr,
  formatUsdt,
} from "@/components/agent/AgentShell";
import { Input } from "@/components/ui/Input";
import { LoadMore, usePagedList } from "@/components/ui/LoadMore";
import { apiGet } from "@/lib/api/client";
import { usersForAgent } from "@/lib/agent-scope";
import { portalHref } from "@/lib/portals";
import { useAppStore } from "@/lib/store";
import type { User } from "@/lib/types";
import { ChevronRight, Search } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

export default function UsersPage() {
  const session = useAppStore((s) => s.session);
  const storeUsers = useAppStore((s) => s.users);
  const replaceUsers = useAppStore((s) => s.replaceUsers);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setError("");
    const res = await apiGet<{ users: User[] }>("/api/agent/users");
    if (!res.ok) {
      setError(res.error);
      setLoading(false);
      return;
    }
    const me = useAppStore
      .getState()
      .users.find((u) => u.id === session?.userId && u.role === "agent");
    replaceUsers(me ? [me, ...res.data.users] : res.data.users);
    setLoading(false);
  }, [replaceUsers, session?.userId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const scoped = useMemo(
    () => usersForAgent(storeUsers, session?.userId),
    [storeUsers, session?.userId],
  );

  const q = query.trim().toLowerCase();
  const digits = query.replace(/\D/g, "");
  const rows = useMemo(
    () =>
      [...scoped]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .filter((user) => {
          if (!q) return true;
          if (digits && user.phone.includes(digits)) return true;
          return (
            user.name.toLowerCase().includes(q) ||
            (user.email || "").toLowerCase().includes(q)
          );
        }),
    [scoped, q, digits],
  );
  const page = usePagedList(rows, 20);

  return (
    <AgentPage
      title="Members"
      action={
        <div className="w-full sm:w-56">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            left={<Search size={15} className="text-ink-faint" />}
            aria-label="Search members"
          />
        </div>
      }
    >
      {error ? (
        <p className="rounded-2xl bg-danger-soft px-3 py-2 text-[13px] font-medium text-danger">
          {error}
        </p>
      ) : null}

      {loading ? (
        <div className="rounded-[18px] border border-line bg-bg-elevated px-5 py-14 text-center text-[13px] text-ink-soft">
          Loading…
        </div>
      ) : error ? null : rows.length === 0 ? (
        <div className="rounded-[18px] border border-line bg-bg-elevated px-5 py-14 text-center text-[13px] text-ink-soft">
          {q
            ? "No matching members."
            : "Assigned members appear here after the desk maps them to your book."}
        </div>
      ) : (
        <>
          <ul className="space-y-2">
            {page.visible.map((user) => {
              const initial = (user.name?.trim()?.[0] || "U").toUpperCase();
              return (
                <li key={user.id}>
                  <Link
                    href={portalHref("agent", `/users/${user.id}`)}
                    className="ios-press flex items-center gap-3 rounded-[14px] border border-line bg-bg-elevated px-3 py-2.5"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-accent-soft font-display text-[12px] font-semibold text-accent">
                      {user.avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={user.avatarUrl}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        initial
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate font-display text-[15px] font-semibold tracking-tight text-ink">
                          {user.name || "Member"}
                        </p>
                        <StatusBadge status={user.status} />
                      </div>
                      <p className="mt-0.5 truncate text-[12px] tabular-nums text-ink-soft">
                        {user.phone}
                        {user.email ? ` · ${user.email}` : ""}
                      </p>
                      <p className="mt-1 text-[11px] tabular-nums text-ink-faint">
                        {formatUsdt(user.balanceUsdt)} ·{" "}
                        {formatInr(user.balanceInr)}
                      </p>
                    </div>
                    <ChevronRight size={16} className="shrink-0 text-ink-faint" />
                  </Link>
                </li>
              );
            })}
          </ul>
          <LoadMore
            shown={page.shown}
            total={page.total}
            onMore={page.loadMore}
          />
        </>
      )}
    </AgentPage>
  );
}
