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
      href={portalHref("app", "/inbox")}
      aria-label={label}
      title={label}
      className={cn(
        "ios-press relative inline-flex h-11 w-11 items-center justify-center rounded-full border border-line bg-bg-elevated text-ink",
        className,
      )}
    >
      <Bell size={15} />
      {unread > 0 ? (
        <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-0.5 text-[9px] font-bold leading-none text-white">
          {unread > 9 ? "9+" : unread}
        </span>
      ) : null}
    </Link>
  );
}
