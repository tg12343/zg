"use client";

import { PageIntro } from "@/components/superadmin/SuperShell";
import { Button } from "@/components/ui/Button";
import { StatPill } from "@/components/ui/Card";
import { apiGet } from "@/lib/api/client";
import { cn } from "@/lib/cn";
import { formatInr, formatUsdt, formatWhen, prettyPhone } from "@/lib/format";
import { Search } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

type MemberRow = {
  id: string;
  name: string;
  phone: string;
  status: string;
  balanceUsdt: number;
  balanceInr: number;
  inviteCode: string;
  agentName: string;
  agentUsername: string;
  createdAt: string;
};

type MembersPayload = {
  members: MemberRow[];
  totals: {
    count: number;
    active: number;
    bookUsdt: number;
  };
};

export default function MembersPage() {
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [totals, setTotals] = useState<MembersPayload["totals"] | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const res = await apiGet<MembersPayload>("/api/admin/members");
    if (!res.ok) {
      setError(res.error);
      setMembers([]);
      setTotals(null);
    } else {
      setMembers(res.data.members);
      setTotals(res.data.totals);
      setError("");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return members;
    return members.filter((member) => {
      const hay = [
        member.name,
        member.phone,
        member.inviteCode,
        member.agentName,
        member.agentUsername,
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [members, query]);

  return (
    <div className="space-y-5">
      <PageIntro
        title="Members"
        lede="Every member account, desk, and live USDT balance."
      />

      {error ? (
        <div className="rounded-[14px] border border-line bg-bg-elevated px-4 py-6">
          <p className="text-[13px] font-medium text-danger">{error}</p>
          <Button type="button" className="mt-3" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      ) : null}

      <section className="grid grid-cols-3 gap-2.5">
        <StatPill
          label="Members"
          value={totals ? String(totals.count) : "—"}
        />
        <StatPill
          label="Active"
          value={totals ? String(totals.active) : "—"}
          tone="accent"
        />
        <StatPill
          label="Book USDT"
          value={totals ? formatUsdt(totals.bookUsdt) : "—"}
          tone="accent"
        />
      </section>

      <div className="relative max-w-sm">
        <Search
          size={15}
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-faint"
        />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search members"
          className="min-h-11 w-full rounded-xl border border-line bg-bg pr-3 pl-9 text-[13px] outline-none focus:border-accent/50"
        />
      </div>

      {loading ? (
        <p className="text-[13px] text-ink-soft">Loading…</p>
      ) : error ? null : filtered.length === 0 ? (
        <div className="rounded-[16px] border border-dashed border-line bg-bg-elevated px-4 py-12 text-center">
          <p className="text-[14px] font-semibold text-ink">
            {members.length === 0 ? "No members yet" : "No matching members"}
          </p>
          <p className="mt-1 text-[12px] text-ink-soft">
            {members.length === 0
              ? "New sign-ups will show here with their balances."
              : "Try a name, phone, or invite code."}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-[16px] border border-line bg-bg-elevated">
          {filtered.map((member) => {
            const locked = member.status === "locked";
            return (
              <li key={member.id} className="px-4 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-navy font-display text-[15px] font-semibold text-white">
                      {(member.name?.[0] || "M").toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-display text-[15px] font-semibold tracking-tight text-ink">
                        {member.name || "Member"}
                      </p>
                      <p className="truncate text-[11px] text-ink-faint">
                        {prettyPhone(member.phone)}
                        {member.inviteCode ? ` · ${member.inviteCode}` : ""}
                      </p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em]",
                      locked
                        ? "bg-danger-soft text-danger"
                        : "bg-success-soft text-success",
                    )}
                  >
                    {locked ? "Held" : "Live"}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="rounded-[12px] bg-black/[0.03] px-2.5 py-2">
                    <p className="text-[10px] font-medium text-ink-faint">
                      USDT
                    </p>
                    <p className="mt-0.5 font-display text-[15px] font-semibold tabular-nums tracking-tight text-ink">
                      {formatUsdt(member.balanceUsdt)}
                    </p>
                  </div>
                  <div className="rounded-[12px] bg-black/[0.03] px-2.5 py-2">
                    <p className="text-[10px] font-medium text-ink-faint">INR</p>
                    <p className="mt-0.5 font-display text-[15px] font-semibold tabular-nums tracking-tight text-ink">
                      {formatInr(member.balanceInr)}
                    </p>
                  </div>
                </div>

                <p className="mt-3 text-[11px] text-ink-faint">
                  {member.agentName
                    ? `${member.agentName}${member.agentUsername ? ` · @${member.agentUsername}` : ""}`
                    : "No desk"}
                  {" · "}
                  {formatWhen(member.createdAt)}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
