"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { UserShell } from "@/components/user/UserShell";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { cn } from "@/lib/cn";
import { copyText } from "@/lib/format";
import { useAppStore } from "@/lib/store";
import type { Deposit } from "@/lib/types";
import { ArrowRight, Check, Copy } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";

const networks = ["TRC20", "BEP20"] as const;

export default function DepositPage() {
  return (
    <RequireAuth roles={["user", "admin", "superadmin"]}>
      <DepositInner />
    </RequireAuth>
  );
}

function DepositInner() {
  const settings = useAppStore((s) => s.settings);
  const createUsdtDeposit = useAppStore((s) => s.createUsdtDeposit);
  const user = useAppStore(
    (s) => s.users.find((u) => u.id === s.session?.userId) ?? null,
  );
  const [network, setNetwork] = useState<(typeof networks)[number]>("TRC20");
  const [amount, setAmount] = useState("");
  const [txHash, setTxHash] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [copied, setCopied] = useState(false);
  const lock = useRef(false);

  if (!user) {
    return (
      <UserShell title="Deposit">
        <p className="text-[13px] text-ink-soft">Account not found.</p>
      </UserShell>
    );
  }

  const address = network === "TRC20" ? settings.trc20Address : settings.bep20Address;
  const qr = network === "TRC20" ? settings.trc20QrUrl : settings.bep20QrUrl;

  const onCopy = async () => {
    try {
      await copyText(address);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setError("Could not copy the address. Select it and copy manually.");
    }
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (lock.current) return;
    setError("");
    setDone("");
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setError("Enter a valid USDT amount.");
      return;
    }
    if (value < settings.minUsdtDeposit) {
      setError(`Minimum deposit is ${settings.minUsdtDeposit} USDT.`);
      return;
    }
    lock.current = true;
    const input: Omit<Deposit, "id" | "status" | "createdAt"> = {
      userId: user.id,
      userPhone: user.phone,
      amountUsdt: value,
      network,
      ...(txHash.trim() ? { txHash: txHash.trim() } : {}),
    };
    createUsdtDeposit(input);
    lock.current = false;
    setAmount("");
    setTxHash("");
    setDone(`${value} USDT on ${network} is pending approval.`);
  };

  return (
    <UserShell title="Deposit">
      <div className="space-y-4">
        <p className="rise text-[13px] leading-relaxed text-ink-soft">
          Send USDT to the desk wallet, then submit the amount. It stays pending until approved.
        </p>

        <div className="rise rise-d1 grid grid-cols-2 gap-1 rounded-full bg-black/[0.04] p-1">
          {networks.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => {
                setNetwork(item);
                setCopied(false);
              }}
              className={cn(
                "ios-press rounded-full py-2.5 text-[13px] font-semibold",
                network === item ? "bg-white text-ink shadow-sm" : "text-ink-soft",
              )}
            >
              {item}
            </button>
          ))}
        </div>

        <section className="glass-card rise rise-d2 rounded-[22px] p-4">
          <p className="text-center text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
            {network} wallet
          </p>
          <div className="mx-auto mt-3 w-fit rounded-[24px] bg-white p-3 shadow-[0_10px_30px_-18px_rgba(10,10,10,0.35)]">
            {/* QR comes from platform settings, including remote generator URLs. */}
            <img
              src={qr}
              alt={`${network} deposit QR`}
              width={220}
              height={220}
              className="h-44 w-44 rounded-2xl object-contain"
            />
          </div>
          <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
            Wallet address
          </p>
          <p className="mt-1 break-all font-mono text-[12px] leading-relaxed text-ink select-all">
            {address}
          </p>
          <Button type="button" variant="soft" className="mt-3 w-full" onClick={onCopy}>
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? "Copied" : "Copy address"}
          </Button>
          <p className="mt-3 rounded-2xl bg-warning-soft px-3 py-2 text-[12px] leading-relaxed text-warning">
            Send only USDT on {network}. Other assets or networks can be lost.
          </p>
        </section>

        <form onSubmit={onSubmit} className="glass-card rise rise-d3 space-y-3.5 rounded-[22px] p-4">
          <Field
            label="Amount"
            hint={`Minimum ${settings.minUsdtDeposit} USDT`}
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
          <Field label="Transaction hash" hint="Optional. Helps the desk match your transfer.">
            <Input
              value={txHash}
              onChange={(e) => setTxHash(e.target.value)}
              placeholder="Paste hash"
              autoComplete="off"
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
          <Button type="submit" className="h-12 w-full text-[14px]">
            Submit deposit
          </Button>
        </form>

        <Link
          href="/app/deposit/inr"
          className="ios-press glass-card flex items-center justify-between rounded-[22px] px-4 py-3.5"
        >
          <span>
            <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
              Pay in rupees
            </span>
            <span className="mt-0.5 block text-[14px] font-semibold text-ink">INR deposit</span>
          </span>
          <ArrowRight size={16} className="text-accent" />
        </Link>
      </div>
    </UserShell>
  );
}
