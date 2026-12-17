"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { BackLink } from "@/components/user/BackLink";
import { UserShell } from "@/components/user/UserShell";
import { Button } from "@/components/ui/Button";
import { portalHref } from "@/lib/portals";
import Link from "next/link";

/**
 * INR desk deposits were local-only and the table was removed.
 * Keep the route so old links don’t 404; send members to USDT deposit.
 */
export default function InrDepositPage() {
  return (
    <RequireAuth roles={["user", "agent", "superadmin"]}>
      <UserShell title="INR deposit">
        <BackLink href={portalHref("app", "/deposit")} label="USDT deposit" />
        <div className="space-y-4 rounded-2xl border border-line bg-bg-elevated p-4">
          <p className="text-[14px] font-semibold text-ink">
            INR deposits are not available
          </p>
          <p className="text-[13px] leading-relaxed text-ink-soft">
            Use a USDT deposit instead. Amounts are saved on your account in
            Supabase after the desk approves.
          </p>
          <Link href={portalHref("app", "/deposit")}>
            <Button type="button" className="h-12 w-full text-[14px]">
              Go to USDT deposit
            </Button>
          </Link>
        </div>
      </UserShell>
    </RequireAuth>
  );
}
