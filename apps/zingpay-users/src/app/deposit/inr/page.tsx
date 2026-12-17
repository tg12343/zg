"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { BackLink } from "@/components/user/BackLink";
import { UserShell } from "@/components/user/UserShell";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { cn } from "@/lib/cn";
import { formatInr, formatUsdt } from "@/lib/format";
import { portalHref } from "@/lib/portals";
import { useAppStore } from "@/lib/store";
import Link from "next/link";
import { useRef, useState } from "react";

export default function InrDepositPage() {
  return (
    <RequireAuth roles={["user", "agent", "superadmin"]}>
      <InrDepositInner />
    </RequireAuth>
  );
}

function InrDepositInner() {
  const settings = useAppStore((s) => s.settings);
  const createInrDeposit = useAppStore((s) => s.createInrDeposit);
  const user = useAppStore(
    (s) => s.users.find((u) => u.id === s.session?.userId) ?? null,
  );
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const lock = useRef(false);

  if (!user) {
    return (
      <UserShell title="INR deposit">
        <p className="text-[13px] text-ink-soft">Account not found.</p>
      </UserShell>
    );
  }

  const value = Number(amount);
  const estimate =
    Number.isFinite(value) && value > 0 && settings.usdtInrRate > 0
      ? value / settings.usdtInrRate
      : 0;

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (lock.current) return;
    setError("");
    setDone("");
    if (!Number.isFinite(value) || value <= 0) {
      setError("Enter a valid INR amount.");
      return;
    }
    if (value < settings.minInrDeposit) {
      setError(`Minimum deposit is ${formatInr(settings.minInrDeposit)}.`);
      return;
    }
    lock.current = true;
    createInrDeposit({
      userId: user.id,
      userPhone: user.phone,
      amountInr: value,
      ...(reference.trim() ? { proofUrl: reference.trim() } : {}),
    });
    lock.current = false;
    setAmount("");
    setReference("");
    setDone(`${formatInr(value)} is pending approval.`);
  };

  return (
    <UserShell title="INR deposit">
      <BackLink href={portalHref("app", "/deposit")} label="USDT deposit" />
      <form onSubmit={onSubmit} className="space-y-4">
        <p className="text-[13px] leading-relaxed text-ink-soft">
          Choose an amount. Approved INR deposits are credited as USDT at the desk rate of {formatInr(settings.usdtInrRate)}.
        </p>

        <div className="grid grid-cols-3 gap-2">
          {settings.inrPresetAmounts.map((preset) => {
            const active = Number(amount) === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => setAmount(String(preset))}
                className={cn(
                  "ios-press rounded-2xl border px-2 py-3 text-[13px] font-semibold tabular-nums",
                  active
                    ? "border-accent bg-accent-soft text-accent"
                    : "border-line bg-white/80 text-ink",
                )}
              >
                ₹{preset.toLocaleString("en-IN")}
              </button>
            );
          })}
        </div>

        <div className="glass-card space-y-3.5 rounded-[18px] p-4">
          <Field
            label="Amount"
            hint={`Minimum ${formatInr(settings.minInrDeposit)}`}
            error={error || undefined}
          >
            <Input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="decimal"
              placeholder="0"
              autoComplete="off"
              left={<span className="text-[14px] font-semibold text-ink-faint">₹</span>}
            />
          </Field>
          <Field label="UTR or reference" hint="Optional payment reference for the desk.">
            <Input
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="UTR / reference"
              autoComplete="off"
            />
          </Field>
          <div className="rounded-2xl bg-accent-soft px-3.5 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent">
              Estimated credit
            </p>
            <p className="font-display mt-1 text-2xl font-semibold tracking-tight text-ink">
              {formatUsdt(estimate)}
            </p>
          </div>
          {done ? (
            <p className="rounded-2xl bg-success-soft px-3 py-2 text-[13px] font-medium text-success" role="status">
              {done}{" "}
              <Link href={portalHref("app", "/profile/order-history")} className="underline">
                View history
              </Link>
            </p>
          ) : null}
          <Button type="submit" className="h-12 w-full text-[14px]">
            Submit INR deposit
          </Button>
        </div>
      </form>
    </UserShell>
  );
}
