"use client";

import { AgentPage } from "@/components/agent/AgentShell";
import { useUnreadNotifications } from "@/hooks/useUnreadNotifications";
import { portalHref } from "@/lib/portals";
import { MessageSquare } from "lucide-react";
import Link from "next/link";

export default function AgentInboxPage() {
  const { unread, threads, refresh, error, ready } = useUnreadNotifications();

  return (
    <AgentPage
      title="Inbox"
      subtitle="Sell chats waiting for your reply."
      action={
        <button
          type="button"
          onClick={() => void refresh()}
          className="ios-press inline-flex min-h-11 items-center text-[12px] font-semibold text-accent"
        >
          Refresh
        </button>
      }
    >
      {error ? (
        <p className="mb-3 rounded-xl bg-danger-soft px-3 py-2 text-[12px] font-medium text-danger">
          {error}
        </p>
      ) : null}

      {!ready ? (
        <p className="text-[13px] text-ink-soft">Loading inbox…</p>
      ) : error ? null : unread === 0 ? (
        <div className="rounded-[14px] border border-dashed border-line bg-bg-elevated px-4 py-8 text-center">
          <MessageSquare className="mx-auto text-ink-faint" size={18} />
          <p className="mt-2 text-[13px] font-semibold text-ink">All caught up</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {threads.map((t) => (
            <li key={`${t.scope}-${t.id}`}>
              <Link
                href={portalHref("agent", `/orders/${t.id}`)}
                className="ios-press flex items-start gap-3 rounded-[14px] border border-line bg-bg-elevated px-3.5 py-3"
              >
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-danger-soft text-danger">
                  <MessageSquare size={15} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-[13px] font-semibold text-ink">
                      Sell chat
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
    </AgentPage>
  );
}
