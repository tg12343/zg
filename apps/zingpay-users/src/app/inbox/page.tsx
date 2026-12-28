"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { UserShell } from "@/components/user/UserShell";
import { useUnreadNotifications } from "@/hooks/useUnreadNotifications";
import { portalHref } from "@/lib/portals";
import { MessageSquare } from "lucide-react";
import Link from "next/link";

export default function UserInboxPage() {
  return (
    <RequireAuth roles={["user", "agent", "superadmin"]}>
      <InboxInner />
    </RequireAuth>
  );
}

function InboxInner() {
  const { unread, threads, refresh, error, ready } = useUnreadNotifications();

  return (
    <UserShell title="Inbox">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-[12px] text-ink-soft">
          {!ready
            ? "Loading inbox…"
            : unread > 0
              ? `${unread} chat${unread === 1 ? "" : "s"} need a look`
              : "No new replies"}
        </p>
        <button
          type="button"
          onClick={() => void refresh()}
          className="ios-press inline-flex min-h-11 items-center text-[12px] font-semibold text-accent"
        >
          Refresh
        </button>
      </div>

      {error ? (
        <p className="mb-3 rounded-xl bg-danger-soft px-3 py-2 text-[12px] font-medium text-danger">
          {error}
        </p>
      ) : null}

      {!ready ? (
        <p className="text-[13px] text-ink-soft">Loading…</p>
      ) : error ? null : unread === 0 ? (
        <div className="rounded-[14px] border border-dashed border-line bg-bg-elevated px-4 py-10 text-center">
          <MessageSquare className="mx-auto text-ink-faint" size={18} />
          <p className="mt-2 text-[13px] font-semibold text-ink">Inbox clear</p>
          <p className="mt-1 text-[12px] text-ink-faint">
            Desk and agent replies show up here.
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {threads.map((t) => (
            <li key={`${t.scope}-${t.id}`}>
              <Link
                href={portalHref("app", t.href)}
                className="ios-press flex items-start gap-3 rounded-[14px] border border-line bg-bg-elevated px-3.5 py-3"
              >
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-danger-soft text-danger">
                  <MessageSquare size={15} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-[13px] font-semibold text-ink">
                      {t.scope === "deposit" ? "Deposit desk" : "Sell chat"}
                    </span>
                    <span className="h-2 w-2 shrink-0 rounded-full bg-danger" />
                  </span>
                  <span className="mt-0.5 block text-[11px] text-ink-faint">
                    {t.subtitle}
                  </span>
                  <span className="mt-1 block truncate text-[12px] text-ink-soft">
                    {t.preview}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </UserShell>
  );
}
