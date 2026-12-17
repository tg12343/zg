"use client";

import { PageIntro } from "@/components/superadmin/SuperShell";
import { Card, StatPill } from "@/components/ui/Card";
import { useAppStore } from "@/lib/store";

export default function SuperHealthPage() {
  const users = useAppStore((s) => s.users);
  const deposits = useAppStore((s) => s.deposits);
  const inrDeposits = useAppStore((s) => s.inrDeposits);
  const sellOrders = useAppStore((s) => s.sellOrders);
  const support = useAppStore((s) => s.support);

  const depositCount = deposits.length + inrDeposits.length;
  const threads = new Set(support.map((m) => m.phone)).size;
  const pending =
    deposits.filter((d) => d.status === "pending").length +
    inrDeposits.filter((d) => d.status === "pending").length +
    sellOrders.filter((o) => o.status === "pending").length;

  return (
    <div className="rise space-y-5">
      <PageIntro
        title="Health"
        lede="Live counts from the local store that also feeds the user app and the ops console."
      />

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatPill label="Total users" value={String(users.length)} tone="accent" />
        <StatPill label="Deposits" value={String(depositCount)} />
        <StatPill label="Sell orders" value={String(sellOrders.length)} />
        <StatPill label="Support threads" value={String(threads)} />
      </section>

      <Card>
        <p className="font-display text-[15px] font-semibold">What the counts include</p>
        <ul className="mt-3 space-y-2 text-[13px] leading-relaxed text-ink-soft">
          <li>
            Deposits are {deposits.length} USDT records and {inrDeposits.length} INR records.
          </li>
          <li>
            {pending} of those deposits and sell orders are still pending.
          </li>
          <li>
            Support threads are {threads} unique mobiles across {support.length} messages.
          </li>
          <li>
            {users.filter((u) => u.status === "locked").length} users are locked.
          </li>
        </ul>
      </Card>

      <Card>
        <p className="font-display text-[15px] font-semibold">Store persistence</p>
        <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">
          Zustand persists this data in localStorage under{" "}
          <code className="rounded-md bg-black/[0.04] px-1.5 py-0.5 font-mono text-[12px] text-ink">
            doingpay-store-v1
          </code>
          . It stays on this browser and is the same store the user app and ops console read. Clear
          site data for this origin and reload to return to the seeded demo: four users, one pending
          USDT deposit, one support message, default rates, and an empty audit log.
        </p>
      </Card>
    </div>
  );
}
