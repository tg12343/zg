"use client";

import { PageIntro } from "@/components/superadmin/SuperShell";
import { useUnreadNotifications } from "@/hooks/useUnreadNotifications";
import { cn } from "@/lib/cn";
import { portalHref } from "@/lib/portals";
import { MessageSquare } from "lucide-react";
import Link from "next/link";

export default function AdminInboxPage() {
  const { unread, threads, refresh, error, ready } = useUnreadNotifications();

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <PageIntro title="Inbox" lede="Member replies waiting." />
        <button
          type="button"
          onClick={() => void refresh()}
          className="ios-press inline-flex min-h-11 shrink-0 items-center text-[12px] font-semibold text-accent"
        >
          Refresh
        </button>
      </div>

      {error ? (
        <p className="rounded-xl bg-danger-soft px-3 py-2 text-[12px] font-medium text-danger">
          {error}
        </p>
      ) : null}

      {!ready ? (
        <p className="text-[13px] text-ink-soft">Loading inbox…</p>
      ) : error ? null : unread === 0 ? (
        <div className="rounded-[14px] border border-dashed border-line bg-bg-elevated px-4 py-8 text-center">
          <MessageSquare className="mx-auto text-ink-faint" size={16} />
          <p className="mt-2 text-[13px] font-semibold text-ink">All caught up</p>
        </div>
      ) : (
        <ul className="overflow-hidden rounded-[14px] border border-line bg-bg-elevated">
          {threads.map((t, index) => (
            <li key={`${t.scope}-${t.id}`}>
              <Link
                href={portalHref("admin", t.adminHref)}
                className={cn(
                  "ios-press flex items-start gap-2.5 px-3 py-2.5",
                  index > 0 && "border-t border-line",
                )}
              >
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-danger-soft text-danger">
                  <MessageSquare size={13} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-[13px] font-semibold text-ink">
                      {t.title}
                    </span>
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-danger" />
                  </span>
                  <span className="mt-0.5 block truncate text-[10px] text-ink-faint">
                    {t.subtitle}
                  </span>
                  <span className="mt-0.5 block truncate text-[12px] text-ink-soft">
                    {t.preview}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
