"use client";

import { actorName, formatWhen, PageIntro } from "@/components/superadmin/SuperShell";
import { Card } from "@/components/ui/Card";
import { useAppStore } from "@/lib/store";

export default function SuperAuditPage() {
  const users = useAppStore((s) => s.users);
  const audits = useAppStore((s) => s.audits);
  const rows = audits.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="rise space-y-5">
      <PageIntro
        title="Audit"
        lede="Newest events first. Sign-ins, role changes, deposit decisions, and settings updates stay on this browser, up to 200."
      />

      <Card>
        <div className="flex items-center justify-between gap-3">
          <p className="font-display text-[15px] font-semibold">Events</p>
          <p className="text-[12px] font-semibold text-ink-faint">{rows.length}</p>
        </div>
        {rows.length === 0 ? (
          <p className="mt-3 text-[13px] leading-relaxed text-ink-soft">
            No audit events yet. Actions from this portal, the ops console, and sign-in will list here.
          </p>
        ) : (
          <ul className="mt-2">
            {rows.map((row) => (
              <li key={row.id} className="border-t border-line py-3.5 first:border-t-0">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-[13px] font-semibold text-ink">{row.action}</p>
                  <time className="shrink-0 text-[11px] tabular-nums text-ink-faint">
                    {formatWhen(row.createdAt)}
                  </time>
                </div>
                <p className="mt-1 text-[12px] text-ink-soft">
                  {actorName(users, row)}
                  <span className="text-ink-faint"> · {row.actorRole}</span>
                </p>
                {row.meta ? (
                  <p className="mt-1 break-all text-[12px] text-ink-faint">{row.meta}</p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
