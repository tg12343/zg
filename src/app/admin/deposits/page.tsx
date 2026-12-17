"use client";

import {
  AdminPage,
  AdminTable,
  StatusBadge,
  StatusFilter,
  formatUsdt,
  formatWhen,
} from "@/components/admin/AdminShell";
import { Button } from "@/components/ui/Button";
import { useAppStore } from "@/lib/store";
import type { OrderStatus } from "@/lib/types";
import { useState } from "react";

const filters = ["all", "pending", "approved", "rejected", "completed"] as const;
type Filter = (typeof filters)[number];

export default function DepositsPage() {
  const deposits = useAppStore((s) => s.deposits);
  const setDepositStatus = useAppStore((s) => s.setDepositStatus);
  const [filter, setFilter] = useState<Filter>("pending");
  const rows = deposits.filter((row) => filter === "all" || row.status === filter);

  return (
    <AdminPage
      eyebrow="Queues"
      title="USDT deposits"
      subtitle="Approve credits the member wallet in USDT. Reject leaves the balance unchanged."
      action={<StatusFilter value={filter} onChange={setFilter} options={filters} />}
    >
      <AdminTable
        minWidth="880px"
        columns={["Phone", "Amount", "Network", "Reference", "Status", "When", "Actions"]}
      >
        {rows.length === 0 ? (
          <tr>
            <td colSpan={7} className="px-4 py-12 text-center text-[13px] text-ink-soft">
              No USDT deposits in this view.
            </td>
          </tr>
        ) : (
          rows.map((row) => (
            <tr key={row.id} className="border-b border-black/[0.05] last:border-0">
              <td className="px-4 py-3 font-semibold tabular-nums">{row.userPhone}</td>
              <td className="px-4 py-3 tabular-nums">{formatUsdt(row.amountUsdt)}</td>
              <td className="px-4 py-3">{row.network}</td>
              <td className="max-w-[220px] px-4 py-3 text-ink-soft">
                <p className="truncate font-mono text-[12px]">{row.txHash || "—"}</p>
                {row.proofUrl ? (
                  <a
                    href={row.proofUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-accent"
                  >
                    View proof
                  </a>
                ) : null}
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={row.status} />
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-ink-soft">{formatWhen(row.createdAt)}</td>
              <td className="px-4 py-3">
                <StatusActions
                  status={row.status}
                  onApprove={() => setDepositStatus(row.id, "approved")}
                  onReject={() => setDepositStatus(row.id, "rejected")}
                />
              </td>
            </tr>
          ))
        )}
      </AdminTable>
    </AdminPage>
  );
}

function StatusActions({
  status,
  onApprove,
  onReject,
  onComplete,
}: {
  status: OrderStatus;
  onApprove: () => void;
  onReject: () => void;
  onComplete?: () => void;
}) {
  if (status !== "pending") {
    return <span className="text-[12px] text-ink-faint">Settled</span>;
  }
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="secondary" onClick={onApprove}>
        Approve
      </Button>
      {onComplete ? (
        <Button variant="soft" onClick={onComplete}>
          Complete
        </Button>
      ) : null}
      <Button variant="danger" onClick={onReject}>
        Reject
      </Button>
    </div>
  );
}
