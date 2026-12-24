"use client";

import { cn } from "@/lib/cn";
import { portalHref } from "@/lib/portals";
import { Bell } from "lucide-react";
import Link from "next/link";

export function NotifBell({
  unread = 0,
  className,
}: {
  unread?: number;
  className?: string;
}) {
  const label =
    unread > 0
      ? `${unread > 9 ? "9+" : unread} unread chats`
      : "Inbox";

  return (
    <Link
      href={portalHref("admin", "/inbox")}
      aria-label={label}
      title={label}
      className={cn(
        "ios-press relative inline-flex h-11 w-11 items-center justify-center rounded-full border border-line bg-bg text-ink",
        className,
      )}
    >
      <Bell size={14} />
      {unread > 0 ? (
        <span className="absolute -right-0.5 -top-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-danger px-0.5 text-[8px] font-bold leading-none text-white">
          {unread > 9 ? "9+" : unread}
        </span>
      ) : null}
    </Link>
  );
}
