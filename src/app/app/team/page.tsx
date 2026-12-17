"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { UserShell } from "@/components/user/UserShell";
import { Button } from "@/components/ui/Button";
import { StatPill } from "@/components/ui/Card";
import { copyText, formatUsdt, maskPhone } from "@/lib/format";
import { useAppStore } from "@/lib/store";
import { Check, Copy, Users } from "lucide-react";
import { useState } from "react";

export default function TeamPage() {
  return (
    <RequireAuth roles={["user", "admin", "superadmin"]}>
      <TeamInner />
    </RequireAuth>
  );
}

function TeamInner() {
  const settings = useAppStore((s) => s.settings);
  const users = useAppStore((s) => s.users);
  const deposits = useAppStore((s) => s.deposits);
  const user = useAppStore(
    (s) => s.users.find((u) => u.id === s.session?.userId) ?? null,
  );
  const [copied, setCopied] = useState<"code" | "link" | null>(null);
  const [error, setError] = useState("");

  if (!user) {
    return (
      <UserShell title="Team">
        <p className="text-[13px] text-ink-soft">Account not found.</p>
      </UserShell>
    );
  }

  const team = users.filter((member) => member.referredBy === user.inviteCode);
  const teamIds = new Set(team.map((member) => member.id));
  const teamDeposits = deposits.filter(
    (row) => teamIds.has(row.userId) && row.status !== "rejected",
  );
  const deposited = teamDeposits.reduce((sum, row) => sum + row.amountUsdt, 0);
  const estimate = +((deposited * settings.teamCommissionPercent) / 100).toFixed(4);
  const link =
    typeof window === "undefined"
      ? ""
      : `${window.location.origin}/auth?tab=register&invite=${encodeURIComponent(user.inviteCode)}`;

  const onCopy = async (kind: "code" | "link") => {
    try {
      await copyText(kind === "code" ? user.inviteCode : link);
      setCopied(kind);
      setError("");
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      setError("Could not copy. Select the text and copy it manually.");
    }
  };

  return (
    <UserShell title="Team">
      <div className="space-y-4">
        <p className="rise text-[13px] leading-relaxed text-ink-soft">
          Friends who register with your code join this team. Commission is {settings.teamCommissionPercent}% of their USDT deposits.
        </p>

        <section className="glass-card rise rise-d1 rounded-[22px] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
            Invite code
          </p>
          <p className="font-display mt-1 text-[2rem] font-semibold tracking-[0.12em] text-ink">
            {user.inviteCode}
          </p>
          <p className="mt-2 break-all text-[12px] leading-relaxed text-ink-soft">
            {link || "Preparing invite link…"}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button type="button" variant="soft" onClick={() => onCopy("code")}>
              {copied === "code" ? <Check size={15} /> : <Copy size={15} />}
              {copied === "code" ? "Copied" : "Copy code"}
            </Button>
            <Button type="button" variant="primary" onClick={() => onCopy("link")} disabled={!link}>
              {copied === "link" ? <Check size={15} /> : <Copy size={15} />}
              {copied === "link" ? "Copied" : "Copy link"}
            </Button>
          </div>
          {error ? <p className="mt-2 text-[12px] font-medium text-danger">{error}</p> : null}
        </section>

        <div className="rise rise-d2 grid grid-cols-2 gap-3">
          <StatPill label="Commission" value={`${settings.teamCommissionPercent}%`} tone="accent" />
          <StatPill label="Estimate" value={formatUsdt(estimate)} />
        </div>
        <p className="-mt-2 text-[12px] text-ink-faint">
          Rough estimate from team USDT deposits that are not rejected ({formatUsdt(deposited)} volume).
        </p>

        <section className="glass-card rise rise-d3 rounded-[22px] p-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
              Members
            </p>
            <p className="text-[12px] font-semibold text-ink-soft">{team.length}</p>
          </div>
          {team.length === 0 ? (
            <div className="mt-4 flex flex-col items-center py-6 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                <Users size={20} />
              </span>
              <p className="mt-3 text-[14px] font-semibold text-ink">No teammates yet</p>
              <p className="mt-1 max-w-[16rem] text-[12px] text-ink-faint">
                Share the invite link. New accounts using your code show up here.
              </p>
            </div>
          ) : (
            <ul className="mt-2">
              {team.map((member) => {
                const volume = deposits
                  .filter((row) => row.userId === member.id && row.status !== "rejected")
                  .reduce((sum, row) => sum + row.amountUsdt, 0);
                return (
                  <li
                    key={member.id}
                    className="flex items-center justify-between gap-3 border-b border-line py-3 last:border-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold text-ink">{member.name}</p>
                      <p className="text-[12px] text-ink-faint">{maskPhone(member.phone)}</p>
                    </div>
                    <p className="shrink-0 text-right text-[12px] font-semibold tabular-nums text-ink-soft">
                      {formatUsdt(volume)}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </UserShell>
  );
}
