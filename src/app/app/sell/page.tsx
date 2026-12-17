"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { UserShell } from "@/components/user/UserShell";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { formatInr, formatUsdt } from "@/lib/format";
import { useAppStore } from "@/lib/store";
import { Landmark } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";

export default function SellPage() {
  return (
    <RequireAuth roles={["user", "admin", "superadmin"]}>
      <SellInner />
    </RequireAuth>
  );
}

function maskAccount(account?: string) {
  if (!account) return "";
  const tail = account.slice(-4);
  return `${"•".repeat(Math.max(0, account.length - 4))}${tail}`;
}

function SellInner() {
  const settings = useAppStore((s) => s.settings);
  const createSellOrder = useAppStore((s) => s.createSellOrder);
  const user = useAppStore(
    (s) => s.users.find((u) => u.id === s.session?.userId) ?? null,
  );
  const reserved = useAppStore((s) =>
    s.sellOrders
      .filter((o) => o.userId === s.session?.userId && o.status === "pending")
      .reduce((sum, o) => sum + o.amountUsdt, 0),
  );
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const lock = useRef(false);

  if (!user) {
    return (
      <UserShell title="Sell USDT">
        <p className="text-[13px] text-ink-soft">Account not found.</p>
      </UserShell>
    );
  }

  const hasBank = Boolean(user.bank?.accountNumber && user.bank.ifsc && user.bank.holderName);
  const available = Math.max(0, +(user.balanceUsdt - reserved).toFixed(4));
  const value = Number(amount);
  const preview = Number.isFinite(value) && value > 0 ? value * settings.usdtInrRate : 0;

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (lock.current) return;
    setError("");
    setDone("");
    if (!hasBank || !user.bank) {
      setError("Add a bank account before selling.");
      return;
    }
    if (!Number.isFinite(value) || value <= 0) {
      setError("Enter a valid USDT amount.");
      return;
    }
    if (value < settings.minSellUsdt) {
      setError(`Minimum sell is ${settings.minSellUsdt} USDT.`);
      return;
    }
    if (value > available) {
      setError(`Available to sell is ${formatUsdt(available)}.`);
      return;
    }
    if (user.withdrawalLimitUsdt && value > user.withdrawalLimitUsdt) {
      setError(`Above your withdrawal limit of ${formatUsdt(user.withdrawalLimitUsdt)}.`);
      return;
    }
    lock.current = true;
    createSellOrder({
      userId: user.id,
      userPhone: user.phone,
      amountUsdt: value,
      bankSnapshot: user.bank,
    });
    lock.current = false;
    setAmount("");
    setDone(`Sell of ${formatUsdt(value)} for ${formatInr(value * settings.usdtInrRate)} is pending.`);
  };

  return (
    <UserShell title="Sell USDT">
      <form onSubmit={onSubmit} className="space-y-4">
        <p className="rise text-[13px] leading-relaxed text-ink-soft">
          P2P sell at the live desk rate. INR is paid to the bank saved on your profile.
        </p>

        <section className="glass-card rise rise-d1 rounded-[22px] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
            You receive
          </p>
          <p className="font-display mt-1 text-[2rem] font-semibold leading-none tracking-tight text-ink tabular-nums">
            {formatInr(preview)}
          </p>
          <p className="mt-2 text-[12px] text-ink-soft">
            Rate {formatInr(settings.usdtInrRate)} per USDT · Available {formatUsdt(available)}
          </p>
          {reserved > 0 ? (
            <p className="mt-1 text-[12px] text-ink-faint">
              {formatUsdt(reserved)} is reserved in pending sells.
            </p>
          ) : null}
        </section>

        {!hasBank ? (
          <Link
            href="/app/profile/payment-method"
            className="ios-press glass-card flex items-center gap-3 rounded-[22px] p-4"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-warning-soft text-warning">
              <Landmark size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-semibold text-ink">Bank account required</span>
              <span className="mt-0.5 block text-[12px] text-ink-soft">
                Add a payment method before you can sell.
              </span>
            </span>
          </Link>
        ) : (
          <div className="glass-card rounded-[22px] px-4 py-3 text-[13px] text-ink-soft">
            Paying to {user.bank?.bankName} · {maskAccount(user.bank?.accountNumber)}
          </div>
        )}

        <div className="glass-card space-y-3.5 rounded-[22px] p-4">
          <Field
            label="Amount"
            hint={`Minimum ${settings.minSellUsdt} USDT`}
            error={error || undefined}
          >
            <Input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="decimal"
              placeholder="0.00"
              autoComplete="off"
              right={<span className="text-[12px] font-semibold text-ink-faint">USDT</span>}
            />
          </Field>
          {done ? (
            <p className="rounded-2xl bg-success-soft px-3 py-2 text-[13px] font-medium text-success" role="status">
              {done}{" "}
              <Link href="/app/profile/order-history" className="underline">
                View history
              </Link>
            </p>
          ) : null}
          <Button type="submit" className="h-12 w-full text-[14px]" disabled={!hasBank}>
            Place sell order
          </Button>
        </div>
      </form>
    </UserShell>
  );
}
