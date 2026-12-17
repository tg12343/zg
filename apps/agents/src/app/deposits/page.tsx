"use client";

import { AgentPage } from "@/components/agent/AgentShell";
import { portalHref } from "@/lib/portals";
import Link from "next/link";

export default function AgentDepositsRemovedPage() {
  return (
    <AgentPage
      title="Deposits"
      subtitle="Deposit approval moved to super admin."
    >
      <div className="rounded-[18px] border border-line bg-bg-elevated px-4 py-8 text-center">
        <p className="text-[14px] font-semibold text-ink">
          Agents no longer review deposits
        </p>
        <p className="mt-2 text-[13px] text-ink-soft">
          Members still submit USDT top-ups; only super admin approves them.
        </p>
        <Link
          href={portalHref("agent", "/")}
          className="ios-press mt-4 inline-flex min-h-11 items-center rounded-full bg-navy px-4 text-[13px] font-semibold text-white"
        >
          Back to home
        </Link>
      </div>
    </AgentPage>
  );
}
