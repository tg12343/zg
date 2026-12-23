"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { OrderChat } from "@/components/user/OrderChat";
import { UserShell } from "@/components/user/UserShell";
import { portalHref } from "@/lib/portals";
import { ChevronLeft, X } from "lucide-react";
import Link from "next/link";
import { use } from "react";

export function SellChatClient({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = use(params);
  const backHref = portalHref("app", "/sell");

  return (
    <RequireAuth roles={["user"]}>
      <UserShell
        title="Sell chat"
        hideTabbar
        right={
          <Link
            href={backHref}
            aria-label="Close chat"
            className="ios-press inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-bg-elevated text-ink"
          >
            <X size={15} />
          </Link>
        }
      >
        <div className="flex h-[calc(100dvh-7.75rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))] flex-col gap-2">
          <Link
            href={backHref}
            className="ios-press inline-flex min-h-8 shrink-0 items-center gap-0.5 text-[12px] font-semibold text-ink-soft"
          >
            <ChevronLeft size={15} /> Back to sell
          </Link>
          <div className="min-h-0 flex-1">
            <OrderChat orderId={orderId} selfRole="user" />
          </div>
        </div>
      </UserShell>
    </RequireAuth>
  );
}
