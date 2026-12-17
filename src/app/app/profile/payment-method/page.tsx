"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { BackLink } from "@/components/user/BackLink";
import { UserShell } from "@/components/user/UserShell";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { useAppStore } from "@/lib/store";
import type { BankDetails } from "@/lib/types";
import { useState } from "react";

const empty: BankDetails = {
  holderName: "",
  accountNumber: "",
  ifsc: "",
  bankName: "",
  upiId: "",
};

export default function PaymentMethodPage() {
  return (
    <RequireAuth roles={["user", "admin", "superadmin"]}>
      <PaymentMethodInner />
    </RequireAuth>
  );
}

function PaymentMethodInner() {
  const updateProfile = useAppStore((s) => s.updateProfile);
  const user = useAppStore(
    (s) => s.users.find((u) => u.id === s.session?.userId) ?? null,
  );
  const [form, setForm] = useState<BankDetails>(user?.bank ?? empty);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  if (!user) {
    return (
      <UserShell title="Payment method">
        <p className="text-[13px] text-ink-soft">Account not found.</p>
      </UserShell>
    );
  }

  const set = (key: keyof BankDetails, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setDone("");
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const holderName = form.holderName.trim();
    const accountNumber = form.accountNumber.replace(/\s/g, "");
    const ifsc = form.ifsc.trim().toUpperCase();
    const bankName = form.bankName.trim();
    const upiId = form.upiId?.trim();

    if (holderName.length < 2) {
      setError("Enter the account holder name.");
      return;
    }
    if (!/^\d{9,18}$/.test(accountNumber)) {
      setError("Enter an account number of 9 to 18 digits.");
      return;
    }
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) {
      setError("Enter a valid 11-character IFSC.");
      return;
    }
    if (bankName.length < 2) {
      setError("Enter the bank name.");
      return;
    }
    if (upiId && !upiId.includes("@")) {
      setError("Enter a valid UPI ID or leave it blank.");
      return;
    }

    const bank: BankDetails = {
      holderName,
      accountNumber,
      ifsc,
      bankName,
      ...(upiId ? { upiId } : {}),
    };
    updateProfile(user.id, { bank });
    setForm(bank);
    setError("");
    setDone("Payment method saved. Sells will use this account.");
  };

  return (
    <UserShell title="Payment method">
      <BackLink href="/app/profile" label="Profile" />
      <form onSubmit={onSubmit} className="glass-card space-y-3.5 rounded-[22px] p-4">
        <p className="text-[13px] leading-relaxed text-ink-soft">
          INR from USDT sells is paid to this account.
        </p>
        <Field label="Account holder" error={error || undefined}>
          <Input
            value={form.holderName}
            onChange={(e) => set("holderName", e.target.value)}
            autoComplete="name"
            placeholder="Name on the account"
          />
        </Field>
        <Field label="Account number">
          <Input
            value={form.accountNumber}
            onChange={(e) => set("accountNumber", e.target.value.replace(/[^\d]/g, ""))}
            inputMode="numeric"
            autoComplete="off"
            placeholder="9–18 digits"
          />
        </Field>
        <Field label="IFSC">
          <Input
            value={form.ifsc}
            onChange={(e) => set("ifsc", e.target.value.toUpperCase())}
            autoCapitalize="characters"
            autoComplete="off"
            placeholder="HDFC0001234"
          />
        </Field>
        <Field label="Bank name">
          <Input
            value={form.bankName}
            onChange={(e) => set("bankName", e.target.value)}
            placeholder="HDFC Bank"
          />
        </Field>
        <Field label="UPI ID" hint="Optional.">
          <Input
            value={form.upiId ?? ""}
            onChange={(e) => set("upiId", e.target.value)}
            autoComplete="off"
            placeholder="name@upi"
          />
        </Field>
        {done ? (
          <p className="text-[13px] font-medium text-success" role="status">
            {done}
          </p>
        ) : null}
        <Button type="submit" className="h-12 w-full text-[14px]">
          Save bank
        </Button>
      </form>
    </UserShell>
  );
}
