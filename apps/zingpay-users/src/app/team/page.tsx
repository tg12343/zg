"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { UserShell } from "@/components/user/UserShell";
import { Button } from "@/components/ui/Button";
import { StatPill } from "@/components/ui/Card";
import { apiGet } from "@/lib/api/client";
import { copyText, formatUsdt, maskPhone } from "@/lib/format";
import { portalHref } from "@/lib/portals";
import { useAppStore } from "@/lib/store";
import { Check, Copy, Users } from "lucide-react";
import { useEffect, useState } from "react";

type TeamMember = {
  id: string;
  name: string;
  phone: string;
};

type HomeSummary = {
  inviteCode: string;
  team: {
    members: number;
    memberList?: TeamMember[];
    depositedUsdt: number;
    earnedUsdt: number;
    commissionPercent: number;
  };
};

export default function TeamPage() {
  return (
    <RequireAuth roles={["user", "agent", "superadmin"]}>
      <TeamInner />
    </RequireAuth>
  );
}

function TeamInner() {
  const updateSettings = useAppStore((s) => s.updateSettings);
  const users = useAppStore((s) => s.users);
  const user = useAppStore(
    (s) => s.users.find((u) => u.id === s.session?.userId) ?? null,
  );
  const [copied, setCopied] = useState<"code" | "link" | null>(null);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState<HomeSummary | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [homeRes, settingsRes] = await Promise.all([
        apiGet<HomeSummary>("/api/user/home"),
        apiGet<{
          settings: { teamCommissionPercent: number };
        }>("/api/settings"),
      ]);
      if (cancelled) return;
      if (homeRes.ok) setSummary(homeRes.data);
      if (settingsRes.ok) {
        updateSettings({
          teamCommissionPercent: settingsRes.data.settings.teamCommissionPercent,
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [updateSettings]);

  if (!user) {
    return (
      <UserShell title="Team">
        <p className="text-[13px] text-ink-soft">Account not found.</p>
      </UserShell>
    );
  }

  const inviteCode = summary?.inviteCode || user.inviteCode;
  const commissionPct = summary?.team.commissionPercent ?? 3;
  const team =
    summary?.team.memberList ??
    users
      .filter(
        (member) =>
          member.referredBy?.toUpperCase() === inviteCode.toUpperCase(),
      )
      .map((member) => ({
        id: member.id,
        name: member.name,
        phone: member.phone,
      }));
  const members = summary?.team.members ?? team.length;
  const deposited = summary?.team.depositedUsdt ?? 0;
  const earned = summary?.team.earnedUsdt ?? 0;
  const link = portalHref(
    "app",
    `/auth?tab=register&invite=${encodeURIComponent(inviteCode)}`,
    { absolute: true },
  );

  const onCopy = async (kind: "code" | "link") => {
    try {
      await copyText(kind === "code" ? inviteCode : link);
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
        <p className="text-[13px] leading-relaxed text-ink-soft">
          Friends who register with your code join this team. You earn{" "}
          {commissionPct}% when their USDT deposit is approved.
        </p>

        <section className="rounded-2xl border border-line bg-bg-elevated p-4">
          <p className="text-[11px] font-medium text-ink-faint">Invite code</p>
          <p className="font-display mt-1 text-[2rem] font-semibold tracking-[0.08em] text-ink">
            {inviteCode}
          </p>
          <p className="mt-2 break-all text-[12px] leading-relaxed text-ink-soft">
            {link || "Preparing invite link…"}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button type="button" variant="soft" onClick={() => onCopy("code")}>
              {copied === "code" ? <Check size={15} /> : <Copy size={15} />}
              {copied === "code" ? "Copied" : "Copy code"}
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={() => onCopy("link")}
              disabled={!link}
            >
              {copied === "link" ? <Check size={15} /> : <Copy size={15} />}
              {copied === "link" ? "Copied" : "Copy link"}
            </Button>
          </div>
          {error ? (
            <p className="mt-2 text-[12px] font-medium text-danger">{error}</p>
          ) : null}
        </section>

        <div className="grid grid-cols-2 gap-3">
          <StatPill
            label="Commission"
            value={`${commissionPct}%`}
            tone="accent"
          />
          <StatPill label="Earned" value={formatUsdt(earned)} />
        </div>
        <p className="-mt-2 text-[12px] text-ink-faint">
          Credited from approved team deposits ({formatUsdt(deposited)} volume).
        </p>

        <section className="rounded-2xl border border-line bg-bg-elevated p-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-medium text-ink-faint">Members</p>
            <p className="text-[12px] font-semibold text-ink-soft">{members}</p>
          </div>
          {team.length === 0 ? (
            <div className="mt-4 flex flex-col items-center py-6 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                <Users size={20} />
              </span>
              <p className="mt-3 text-[14px] font-semibold text-ink">
                No teammates yet
              </p>
              <p className="mt-1 max-w-[16rem] text-[12px] text-ink-faint">
                Share the invite link. New accounts using your code show up
                here.
              </p>
            </div>
          ) : (
            <ul className="mt-2">
              {team.map((member) => (
                <li
                  key={member.id}
                  className="flex items-center justify-between gap-3 border-t border-line py-3 first:border-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-ink">
                      {member.name || "Member"}
                    </p>
                    <p className="text-[11px] text-ink-faint">
                      {maskPhone(member.phone)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </UserShell>
  );
}
