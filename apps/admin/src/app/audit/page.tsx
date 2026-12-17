"use client";

import { formatWhen, PageIntro } from "@/components/superadmin/SuperShell";
import { Card } from "@/components/ui/Card";
import { LoadMore, usePagedList } from "@/components/ui/LoadMore";
import { apiGet } from "@/lib/api/client";
import {
  auditLabel,
  auditTone,
  matchesAuditFilter,
  type AuditFilter,
} from "@/lib/audit-labels";
import { cn } from "@/lib/cn";
import { useCallback, useEffect, useMemo, useState } from "react";

type Audit = {
  id: string;
  actorId: string;
  actorRole: string;
  action: string;
  meta: string;
  createdAt: string;
};

const toneClass = {
  default: "bg-black/[0.05] text-ink-soft",
  accent: "bg-accent-soft text-accent",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  success: "bg-success-soft text-success",
} as const;

export default function SuperAuditPage() {
  const [rows, setRows] = useState<Audit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<AuditFilter>("ops");

  const load = useCallback(async () => {
    setLoading(true);
    const res = await apiGet<{ audits: Audit[] }>(
      "/api/admin/audits?limit=200",
    );
    if (!res.ok) {
      setError(res.error);
      setRows([]);
    } else {
      setError("");
      setRows(res.data.audits);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(
    () => rows.filter((r) => matchesAuditFilter(r.action, filter)),
    [rows, filter],
  );
  const page = usePagedList(filtered, 25);

  const tabs: { id: AuditFilter; label: string }[] = [
    { id: "ops", label: "Ops" },
    { id: "auth", label: "Auth" },
    { id: "all", label: "All" },
  ];

  return (
    <div className="rise space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <PageIntro
          title="Audit"
          lede="Live trail from Supabase — deposits, sells, ads, agents, settings."
        />
        <button
          type="button"
          onClick={() => void load()}
          className="text-[12px] font-semibold text-accent"
        >
          Refresh
        </button>
      </div>

      {error ? (
        <p className="rounded-xl bg-danger-soft px-3 py-2 text-[12px] font-medium text-danger">
          {error}
        </p>
      ) : null}

      <div className="flex gap-1 overflow-x-auto rounded-full bg-black/[0.04] p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={cn(
              "ios-press min-h-9 shrink-0 rounded-full px-3.5 text-[12px] font-semibold",
              filter === t.id ? "bg-white text-ink shadow-sm" : "text-ink-soft",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <Card className="p-3.5 sm:p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="font-display text-[15px] font-semibold">Events</p>
          <p className="text-[12px] font-semibold tabular-nums text-ink-faint">
            {loading ? "…" : filtered.length}
          </p>
        </div>
        {loading ? (
          <p className="mt-3 text-[13px] text-ink-soft">Loading…</p>
        ) : filtered.length === 0 ? (
          <p className="mt-3 text-[13px] leading-relaxed text-ink-soft">
            No events in this filter.
          </p>
        ) : (
          <>
            <ul className="mt-1">
              {page.visible.map((row) => {
                const tone = auditTone(row.action);
                return (
                  <li
                    key={row.id}
                    className="border-t border-line py-3 first:border-t-0"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[13px] font-semibold text-ink">
                            {auditLabel(row.action)}
                          </p>
                          <span
                            className={cn(
                              "rounded-md px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide",
                              toneClass[tone],
                            )}
                          >
                            {row.action.split(":")[0] || "event"}
                          </span>
                        </div>
                        <p className="mt-1 text-[12px] text-ink-soft">
                          <span className="capitalize">
                            {row.actorRole || "—"}
                          </span>
                          {row.actorId ? (
                            <span className="text-ink-faint">
                              {" "}
                              · {row.actorId.slice(0, 8)}…
                            </span>
                          ) : null}
                        </p>
                        {row.meta ? (
                          <p className="mt-1 break-all text-[11px] text-ink-faint">
                            {row.meta}
                          </p>
                        ) : null}
                      </div>
                      <time className="shrink-0 text-[11px] tabular-nums text-ink-faint">
                        {formatWhen(row.createdAt)}
                      </time>
                    </div>
                  </li>
                );
              })}
            </ul>
            <LoadMore
              shown={page.shown}
              total={page.total}
              step={25}
              onMore={page.loadMore}
            />
          </>
        )}
      </Card>
    </div>
  );
}
