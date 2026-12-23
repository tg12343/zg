"use client";

import { PageIntro } from "@/components/superadmin/SuperShell";
import { LoadMore, usePagedList } from "@/components/ui/LoadMore";
import { apiGet, apiPatch } from "@/lib/api/client";
import { cn } from "@/lib/cn";
import { formatUsdt, formatWhen } from "@/lib/format";
import { portalHref } from "@/lib/portals";
import {
  Check,
  Clock3,
  Download,
  ImageIcon,
  MessageSquare,
  X,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

type DepositItem = {
  id: string;
  userId: string;
  userPhone: string;
  userName?: string;
  amountUsdt: number;
  network: "TRC20" | "BEP20";
  txHash: string;
  proofUrl?: string;
  status: "pending" | "approved" | "rejected" | "completed";
  createdAt: string;
};

type Filter = "pending" | "all" | "approved" | "rejected";

function StatusBadge({ status }: { status: string }) {
  const tones: Record<string, string> = {
    pending: "bg-warning-soft text-warning",
    approved: "bg-success-soft text-success",
    rejected: "bg-danger-soft text-danger",
    completed: "bg-accent-soft text-accent",
  };
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-1.5 py-px text-[9px] font-semibold capitalize",
        tones[status] ?? "bg-black/[0.05] text-ink-soft",
      )}
    >
      {status}
    </span>
  );
}

function shortHash(hash: string) {
  const h = hash.trim();
  if (h.length <= 12) return h;
  return `${h.slice(0, 5)}…${h.slice(-3)}`;
}

function downloadProof(url: string, filename: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

const iconBtn =
  "ios-press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-bg text-ink disabled:cursor-not-allowed disabled:opacity-40";

export default function AdminDepositsPage() {
  const [filter, setFilter] = useState<Filter>("pending");
  const [rows, setRows] = useState<DepositItem[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [proof, setProof] = useState<DepositItem | null>(null);

  const load = useCallback(async (status: Filter) => {
    setLoading(true);
    setError("");
    const res = await apiGet<{
      deposits: DepositItem[];
      pendingCount: number;
    }>(`/api/admin/deposits?status=${status}`);
    if (!res.ok) {
      setError(res.error);
      setRows([]);
      setPendingCount(0);
    } else {
      setRows(res.data.deposits);
      setPendingCount(res.data.pendingCount);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load(filter);
  }, [filter, load]);

  const filters = useMemo(
    () =>
      [
        { id: "pending" as const, label: "Queue", count: pendingCount },
        { id: "approved" as const, label: "Approved" },
        { id: "rejected" as const, label: "Rejected" },
        { id: "all" as const, label: "All" },
      ] as const,
    [pendingCount],
  );
  const page = usePagedList(rows, 20);

  const review = async (id: string, status: "approved" | "rejected") => {
    setBusyId(id);
    setError("");
    const res = await apiPatch<{ deposit: DepositItem }>(
      `/api/admin/deposits/${id}`,
      { status },
    );
    setBusyId(null);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    if (proof?.id === id) setProof(null);
    await load(filter);
  };

  return (
    <div className="space-y-2.5">
      <PageIntro title="Deposits" lede="Approve USDT top-ups." />

      {error ? (
        <p className="rounded-xl bg-danger-soft px-3 py-2 text-[12px] font-medium text-danger">
          {error}
        </p>
      ) : null}

      <div className="flex gap-1 overflow-x-auto rounded-full bg-black/[0.035] p-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={cn(
              "ios-press min-h-8 shrink-0 rounded-full px-2.5 text-[11px] font-semibold",
              filter === f.id ? "bg-white text-ink shadow-sm" : "text-ink-soft",
            )}
          >
            {f.label}
            {"count" in f && typeof f.count === "number" && f.count > 0
              ? ` · ${f.count}`
              : ""}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-[12px] text-ink-soft">Loading…</p>
      ) : error ? null : rows.length === 0 ? (
        <div className="rounded-[14px] border border-dashed border-line bg-bg-elevated px-4 py-8 text-center">
          <Clock3 className="mx-auto text-ink-faint" size={16} />
          <p className="mt-2 text-[13px] font-semibold text-ink">
            {filter === "pending" ? "Queue clear" : "Nothing here"}
          </p>
        </div>
      ) : (
        <>
        <ul className="overflow-hidden rounded-[14px] border border-line bg-bg-elevated">
          {page.visible.map((row, index) => {
            const name = row.userName?.trim() || "Member";
            const pending = row.status === "pending";
            return (
              <li
                key={row.id}
                className={cn(
                  "px-3 py-2.5",
                  index > 0 && "border-t border-line",
                )}
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-navy text-[11px] font-semibold text-white">
                    {name[0]?.toUpperCase() || "M"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-[13px] font-semibold text-ink">
                        {name}
                      </p>
                      <StatusBadge status={row.status} />
                    </div>
                    <p className="mt-0.5 truncate text-[10px] text-ink-faint">
                      {row.network} · {formatWhen(row.createdAt)} ·{" "}
                      <span className="font-mono">{shortHash(row.txHash)}</span>
                    </p>
                  </div>
                  <p className="shrink-0 font-display text-[13px] font-semibold tabular-nums text-ink">
                    {formatUsdt(row.amountUsdt)}
                  </p>
                </div>

                <div className="mt-2 flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!row.proofUrl}
                    onClick={() => setProof(row)}
                    aria-label="View proof"
                    className={iconBtn}
                  >
                    <ImageIcon size={14} />
                  </button>
                  <Link
                    href={portalHref("admin", `/deposits/${row.id}`)}
                    aria-label="Chat"
                    className={iconBtn}
                  >
                    <MessageSquare size={14} />
                  </Link>
                  {pending ? (
                    <>
                      <button
                        type="button"
                        disabled={busyId === row.id}
                        aria-label="Reject"
                        onClick={() => void review(row.id, "rejected")}
                        className="ios-press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-danger-soft text-danger disabled:opacity-45"
                      >
                        <X size={15} />
                      </button>
                      <button
                        type="button"
                        disabled={busyId === row.id}
                        onClick={() => void review(row.id, "approved")}
                        className="ios-press ml-auto inline-flex h-10 items-center gap-1 rounded-full bg-accent px-3.5 text-[12px] font-semibold text-navy disabled:opacity-45"
                      >
                        <Check size={14} />
                        {busyId === row.id ? "…" : "Approve"}
                      </button>
                    </>
                  ) : (
                    <span className="ml-auto text-[10px] font-medium capitalize text-ink-faint">
                      {row.status}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        <LoadMore
          shown={page.shown}
          total={page.total}
          onMore={page.loadMore}
        />
        </>
      )}

      {proof?.proofUrl ? (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-navy/75"
          role="dialog"
          aria-modal="true"
          onClick={() => setProof(null)}
        >
          <div
            className="flex h-full w-full flex-col bg-bg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-line px-3.5 py-2.5 pt-[max(0.65rem,env(safe-area-inset-top))]">
              <p className="min-w-0 truncate text-[12px] font-semibold text-ink">
                Proof · {formatUsdt(proof.amountUsdt)}
              </p>
              <button
                type="button"
                aria-label="Close"
                className={iconBtn}
                onClick={() => setProof(null)}
              >
                <X size={15} />
              </button>
            </div>
            <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={proof.proofUrl}
                alt="Deposit proof"
                className="max-h-full max-w-full object-contain"
              />
            </div>
            <div className="flex gap-2 border-t border-line px-3.5 py-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={() =>
                  downloadProof(
                    proof.proofUrl!,
                    `deposit-${proof.id.slice(0, 8)}.jpg`,
                  )
                }
                className="ios-press inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full border border-line text-[12px] font-semibold text-ink"
              >
                <Download size={14} /> Download
              </button>
              <button
                type="button"
                onClick={() => setProof(null)}
                className="ios-press inline-flex h-10 flex-1 items-center justify-center rounded-full bg-navy text-[12px] font-semibold text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
