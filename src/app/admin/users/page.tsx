"use client";

import { AdminPage, StatusBadge, formatInr, formatUsdt } from "@/components/admin/AdminShell";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useAppStore } from "@/lib/store";
import { Lock, Search, Unlock } from "lucide-react";
import { useState } from "react";

export default function UsersPage() {
  const users = useAppStore((s) => s.users);
  const session = useAppStore((s) => s.session);
  const lockUser = useAppStore((s) => s.lockUser);
  const [query, setQuery] = useState("");
  const digits = query.replace(/\D/g, "");
  const rows = [...users]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .filter((user) => !digits || user.phone.includes(digits));

  return (
    <AdminPage
      eyebrow="Directory"
      title="Users"
      subtitle="Search by mobile, lock an account, or credit and debit USDT and INR."
      action={
        <div className="w-full sm:w-72">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by phone"
            inputMode="numeric"
            left={<Search size={16} className="text-ink-faint" />}
            aria-label="Search by phone"
          />
        </div>
      }
    >
      {rows.length === 0 ? (
        <div className="glass-card rounded-[22px] px-5 py-12 text-center text-[13px] text-ink-soft">
          No users match that phone.
        </div>
      ) : (
        <ul className="grid gap-3 xl:grid-cols-2">
          {rows.map((user) => {
            const self = user.id === session?.userId;
            const locked = user.status === "locked";
            return (
              <li key={user.id} className="glass-card rounded-[22px] p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-display text-[16px] font-semibold tracking-tight">
                      {user.name}
                    </p>
                    <p className="mt-0.5 text-[13px] font-semibold tabular-nums text-ink-soft">
                      {user.phone}
                    </p>
                    <p className="mt-1 text-[11px] uppercase tracking-[0.12em] text-ink-faint">
                      {user.role} · {user.inviteCode}
                    </p>
                  </div>
                  <StatusBadge status={user.status} />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-2xl bg-white/70 px-3 py-2.5">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
                      USDT
                    </p>
                    <p className="mt-0.5 text-[14px] font-semibold tabular-nums">
                      {formatUsdt(user.balanceUsdt)}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white/70 px-3 py-2.5">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
                      INR
                    </p>
                    <p className="mt-0.5 text-[14px] font-semibold tabular-nums">
                      {formatInr(user.balanceInr)}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <Button
                    variant={locked ? "soft" : "danger"}
                    disabled={self}
                    title={self ? "The signed-in account stays open" : undefined}
                    onClick={() => lockUser(user.id, !locked)}
                  >
                    {locked ? <Unlock size={14} /> : <Lock size={14} />}
                    {locked ? "Unlock" : "Lock"}
                  </Button>
                  <AdjustForm userId={user.id} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </AdminPage>
  );
}

function AdjustForm({ userId }: { userId: string }) {
  const adjustBalance = useAppStore((s) => s.adjustBalance);
  const [usdt, setUsdt] = useState("");
  const [inr, setInr] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const usdtDelta = usdt.trim() === "" ? 0 : Number(usdt);
    const inrDelta = inr.trim() === "" ? 0 : Number(inr);
    if (!Number.isFinite(usdtDelta) || !Number.isFinite(inrDelta)) {
      setError("Enter a valid amount.");
      setDone(false);
      return;
    }
    if (usdtDelta === 0 && inrDelta === 0) {
      setError("Enter a USDT or INR change.");
      setDone(false);
      return;
    }
    adjustBalance(userId, usdtDelta, inrDelta);
    setUsdt("");
    setInr("");
    setError("");
    setDone(true);
  }

  return (
    <form onSubmit={onSubmit} className="flex min-w-0 flex-1 flex-col gap-2 sm:items-end">
      <div className="flex w-full flex-wrap items-center gap-2 sm:justify-end">
        <Input
          className="w-[7.5rem]"
          inputMode="decimal"
          placeholder="USDT"
          aria-label="USDT adjustment"
          value={usdt}
          onChange={(e) => {
            setUsdt(e.target.value);
            setDone(false);
          }}
        />
        <Input
          className="w-[7.5rem]"
          inputMode="decimal"
          placeholder="INR"
          aria-label="INR adjustment"
          value={inr}
          onChange={(e) => {
            setInr(e.target.value);
            setDone(false);
          }}
        />
        <Button type="submit" variant="soft">
          Apply
        </Button>
      </div>
      <p className="text-[11px] text-ink-faint">
        {error ? <span className="font-medium text-danger">{error}</span> : null}
        {!error && done ? <span className="font-semibold text-accent">Balance updated.</span> : null}
        {!error && !done ? "Use + to credit and − to debit." : null}
      </p>
    </form>
  );
}
