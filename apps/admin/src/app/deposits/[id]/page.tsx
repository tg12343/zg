"use client";

import { DepositChat } from "@/components/admin/DepositChat";
import { portalHref } from "@/lib/portals";
import { ChevronLeft, X } from "lucide-react";
import Link from "next/link";
import { use } from "react";

export default function AdminDepositChatPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const backHref = portalHref("admin", "/deposits");

  return (
    <div className="flex h-[calc(100dvh-9.25rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))] flex-col gap-2 sm:h-auto sm:min-h-[70vh]">
      <div className="flex shrink-0 items-center justify-between gap-2">
        <Link
          href={backHref}
          className="ios-press inline-flex min-h-11 items-center gap-0.5 text-[12px] font-semibold text-ink-soft"
        >
          <ChevronLeft size={15} /> Back to queue
        </Link>
        <Link
          href={backHref}
          aria-label="Close chat"
          className="ios-press inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-bg text-ink"
        >
          <X size={15} />
        </Link>
      </div>
      <div className="min-h-0 flex-1">
        <DepositChat depositId={id} />
      </div>
    </div>
  );
}
