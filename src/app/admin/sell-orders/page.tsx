"use client";

import {
  AdminPage,
  AdminTable,
  StatusBadge,
  StatusFilter,
  formatInr,
  formatUsdt,
  formatWhen,
} from "@/components/admin/AdminShell";
import { Button } from "@/components/ui/Button";
import { useAppStore } from "@/lib/store";
import { useState } from "react";

const filters = ["all", "pending", "approved", "rejected", "completed"] as const;
type Filter = (typeof filters)[number];

export default function SellOrdersPage() {
  const sellOrders = useAppStore((s) => s.sellOrders);
  const setSellStatus = useAppStore((s) => s.setSellStatus);
  const [filter, setFilter] = useState<Filter>("pending");
  const rows = sellOrders.filter((row) => filter === "all" || row.status === filter);

  return (
    <AdminPage
      eyebrow="P2P"
      title="Sell orders"
      subtitle="Choose one outcome while an order is pending. Approve, reject, and complete each settle the order a single time."
      action={<StatusFilter value={filter} onChange={setFilter} options={filters} />}
    >
      <AdminTable
        minWidth="980px"
        columns={["Phone", "USDT", "INR", "Rate", "Bank", "Status", "When", "Actions"]}
      >
        {rows.length === 0 ? (
          <tr>
            <td colSpan={8} className="px-4 py-12 text-center text-[13px] text-ink-soft">
              No sell orders in this view.
            </td>
          </tr>
        ) : (
          rows.map((row) => (
            <tr key={row.id} className="border-b border-black/[0.05] last:border-0">
              <td className="px-4 py-3 font-semibold tabular-nums">{row.userPhone}</td>
              <td className="px-4 py-3 tabular-nums">{formatUsdt(row.amountUsdt)}</td>
              <td className="px-4 py-3 tabular-nums">{formatInr(row.amountInr)}</td>
              <td className="px-4 py-3 tabular-nums">{formatInr(row.rate)}</td>
              <td className="max-w-[200px] px-4 py-3 text-[12px] text-ink-soft">
                {row.bankSnapshot ? (
                  <>
                    <p className="font-semibold text-ink">{row.bankSnapshot.holderName}</p>
                    <p className="truncate">{row.bankSnapshot.accountNumber}</p>
                    <p>{row.bankSnapshot.ifsc}</p>
                  </>
                ) : (
                  "—"
                )}
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={row.status} />
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-ink-soft">{formatWhen(row.createdAt)}</td>
              <td className="px-4 py-3">
                {row.status === "pending" ? (
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" onClick={() => setSellStatus(row.id, "approved")}>
                      Approve
                    </Button>
                    <Button variant="soft" onClick={() => setSellStatus(row.id, "completed")}>
                      Complete
                    </Button>
                    <Button variant="danger" onClick={() => setSellStatus(row.id, "rejected")}>
                      Reject
                    </Button>
                  </div>
                ) : (
                  <span className="text-[12px] text-ink-faint">Settled</span>
                )}
              </td>
            </tr>
          ))
        )}
      </AdminTable>
    </AdminPage>
  );
}
