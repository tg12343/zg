"use client";

import {
  AdminPage,
  AdminTable,
  StatusBadge,
  StatusFilter,
  formatInr,
  formatWhen,
} from "@/components/admin/AdminShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Input";
import { useAppStore } from "@/lib/store";
import { useEffect, useState } from "react";

const filters = ["all", "pending", "approved", "rejected", "completed"] as const;
type Filter = (typeof filters)[number];

export default function InrDepositsPage() {
  const inrDeposits = useAppStore((s) => s.inrDeposits);
  const minInrDeposit = useAppStore((s) => s.settings.minInrDeposit);
  const setInrDepositStatus = useAppStore((s) => s.setInrDepositStatus);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const [filter, setFilter] = useState<Filter>("pending");
  const [minDraft, setMinDraft] = useState(String(minInrDeposit));
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setMinDraft(String(minInrDeposit));
  }, [minInrDeposit]);

  const rows = inrDeposits.filter((row) => filter === "all" || row.status === filter);

  function saveMin(e: React.FormEvent) {
    e.preventDefault();
    const next = Number(minDraft);
    if (!Number.isFinite(next) || next < 0) {
      setError("Enter a minimum of 0 or more.");
      setNote("");
      return;
    }
    updateSettings({ minInrDeposit: next });
    setError("");
    setNote("Minimum saved.");
  }

  return (
    <AdminPage
      eyebrow="Queues"
      title="INR deposits"
      subtitle="Approve converts the rupee amount to USDT at the current rate. Set the smallest deposit members can submit."
      action={<StatusFilter value={filter} onChange={setFilter} options={filters} />}
    >
      <Card>
        <form onSubmit={saveMin} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <Field label="Minimum INR deposit" hint="Stored with the rest of platform settings." error={error}>
              <Input
                inputMode="decimal"
                value={minDraft}
                onChange={(e) => {
                  setMinDraft(e.target.value);
                  setNote("");
                  setError("");
                }}
              />
            </Field>
          </div>
          <div className="flex items-center gap-3">
            <Button type="submit" variant="secondary">
              Save limit
            </Button>
            {note ? <span className="text-[12px] font-semibold text-accent">{note}</span> : null}
          </div>
        </form>
      </Card>

      <AdminTable
        minWidth="820px"
        columns={["Phone", "Amount", "Proof", "Status", "When", "Actions"]}
      >
        {rows.length === 0 ? (
          <tr>
            <td colSpan={6} className="px-4 py-12 text-center text-[13px] text-ink-soft">
              No INR deposits in this view.
            </td>
          </tr>
        ) : (
          rows.map((row) => (
            <tr key={row.id} className="border-b border-black/[0.05] last:border-0">
              <td className="px-4 py-3 font-semibold tabular-nums">{row.userPhone}</td>
              <td className="px-4 py-3 tabular-nums">{formatInr(row.amountInr)}</td>
              <td className="px-4 py-3">
                {row.proofUrl ? (
                  <a href={row.proofUrl} target="_blank" rel="noreferrer" className="font-semibold text-accent">
                    View proof
                  </a>
                ) : (
                  <span className="text-ink-faint">—</span>
                )}
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={row.status} />
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-ink-soft">{formatWhen(row.createdAt)}</td>
              <td className="px-4 py-3">
                {row.status === "pending" ? (
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" onClick={() => setInrDepositStatus(row.id, "approved")}>
                      Approve
                    </Button>
                    <Button variant="danger" onClick={() => setInrDepositStatus(row.id, "rejected")}>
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
