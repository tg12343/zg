"use client";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { BackLink } from "@/components/user/BackLink";
import { UserShell } from "@/components/user/UserShell";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { apiGet, apiPut } from "@/lib/api/client";
import { cn } from "@/lib/cn";
import { fileToCompressedDataUrl } from "@/lib/image";
import {
  isBankPayoutKind,
  methodSummary,
  PAYMENT_OPTIONS,
  paymentLabel,
} from "@/lib/payments";
import { portalHref } from "@/lib/portals";
import { useAppStore } from "@/lib/store";
import type { PaymentMethod, PaymentMethodKind, User } from "@/lib/types";
import {
  Building2,
  Check,
  ChevronRight,
  ImagePlus,
  Landmark,
  QrCode,
  Smartphone,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
} from "react";

const OPTION_ICONS: Record<
  PaymentMethodKind,
  ComponentType<{ size?: number; className?: string }>
> = {
  upi: Smartphone,
  erupee: QrCode,
  cash_bank: Building2,
  imps: Landmark,
  neft: Landmark,
  rtgs: Landmark,
  gpay: Wallet,
  phonepe: Wallet,
};

export default function PaymentMethodPage() {
  return (
    <RequireAuth roles={["user", "agent", "superadmin"]}>
      <PaymentMethodInner />
    </RequireAuth>
  );
}

function emptyForm(kind: PaymentMethodKind) {
  return {
    kind,
    upiId: "",
    holderName: "",
    accountNumber: "",
    ifsc: "",
    bankName: "",
    qrDataUrl: "",
  };
}

function PaymentMethodInner() {
  const updateProfile = useAppStore((s) => s.updateProfile);
  const upsertUser = useAppStore((s) => s.upsertUser);
  const user = useAppStore(
    (s) => s.users.find((u) => u.id === s.session?.userId) ?? null,
  );
  const methods = user?.paymentMethods ?? [];
  const [draft, setDraft] = useState<ReturnType<typeof emptyForm> | null>(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const me = await apiGet<{
        id: string;
        paymentMethods?: PaymentMethod[];
        bank?: User["bank"];
        balanceUsdt: number;
        balanceInr: number;
        name: string;
        phone: string;
        inviteCode: string;
        avatarUrl?: string;
        hasMpin?: boolean;
      }>("/api/auth/me");
      if (cancelled) return;
      if (me.ok) {
        const prev =
          useAppStore.getState().users.find((u) => u.id === me.data.id) || null;
        const nextMethods = me.data.paymentMethods || [];
        if (prev) {
          upsertUser({
            ...prev,
            paymentMethods: nextMethods,
            bank: me.data.bank || prev.bank,
            balanceUsdt: Number(me.data.balanceUsdt) || prev.balanceUsdt,
            balanceInr: Number(me.data.balanceInr) || prev.balanceInr,
            name: me.data.name || prev.name,
            phone: me.data.phone || prev.phone,
            inviteCode: me.data.inviteCode || prev.inviteCode,
            avatarUrl: me.data.avatarUrl || prev.avatarUrl,
            mpin: me.data.hasMpin ? "****" : undefined,
          });
        }
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [upsertUser]);

  const byKind = useMemo(() => {
    const map = new Map<PaymentMethodKind, PaymentMethod>();
    for (const m of methods) map.set(m.kind, m);
    return map;
  }, [methods]);

  if (!user) {
    return (
      <UserShell title="Payment methods">
        <p className="text-[13px] text-ink-soft">
          {loading ? "Loading…" : "Account not found."}
        </p>
      </UserShell>
    );
  }

  const saveMethods = async (next: PaymentMethod[]) => {
    setBusy(true);
    setError("");
    const res = await apiPut<{
      paymentMethods: PaymentMethod[];
      bank?: {
        holderName: string;
        accountNumber: string;
        ifsc: string;
        bankName: string;
        upiId?: string;
      } | null;
    }>("/api/user/payment-methods", { paymentMethods: next });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return false;
    }
    updateProfile(user.id, {
      paymentMethods: res.data.paymentMethods || next,
      ...(res.data.bank ? { bank: res.data.bank } : {}),
    });
    return true;
  };

  const startAdd = (kind: PaymentMethodKind) => {
    const existing = byKind.get(kind);
    setError("");
    setDone("");
    setDraft({
      kind,
      upiId: existing?.upiId ?? "",
      holderName: existing?.holderName ?? "",
      accountNumber: existing?.accountNumber ?? "",
      ifsc: existing?.ifsc ?? "",
      bankName: existing?.bankName ?? "",
      qrDataUrl: existing?.qrDataUrl ?? "",
    });
  };

  const onPickQr = async (file: File | null) => {
    if (!file || !draft) return;
    setBusy(true);
    setError("");
    try {
      const qrDataUrl = await fileToCompressedDataUrl(file, {
        maxEdge: 900,
        quality: 0.8,
        maxBytes: 280_000,
      });
      setDraft({ ...draft, qrDataUrl });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read QR image.");
    } finally {
      setBusy(false);
    }
  };

  const onSaveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || busy) return;
    setError("");

    const kind = draft.kind;
    const upiId = draft.upiId.trim();
    const holderName = draft.holderName.trim();
    const accountNumber = draft.accountNumber.replace(/\s/g, "");
    const ifsc = draft.ifsc.trim().toUpperCase();
    const bankName = draft.bankName.trim();

    if (kind === "upi" || kind === "gpay" || kind === "phonepe") {
      if (!upiId.includes("@") || upiId.length < 5) {
        setError("Enter a valid UPI ID (name@bank).");
        return;
      }
    }
    if (kind === "erupee") {
      if (!draft.qrDataUrl) {
        setError("Upload your Digital eRupee QR.");
        return;
      }
    }
    if (isBankPayoutKind(kind)) {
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
    }

    const existing = byKind.get(kind);
    const row: PaymentMethod = {
      id: existing?.id ?? `pay_${Math.random().toString(36).slice(2, 10)}`,
      kind,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
      ...(upiId ? { upiId } : {}),
      ...(draft.qrDataUrl ? { qrDataUrl: draft.qrDataUrl } : {}),
      ...(holderName ? { holderName } : {}),
      ...(accountNumber ? { accountNumber } : {}),
      ...(ifsc ? { ifsc } : {}),
      ...(bankName ? { bankName } : {}),
    };

    const withoutSame = methods.filter((m) => m.kind !== kind);
    const ok = await saveMethods([row, ...withoutSame]);
    if (!ok) return;
    setDraft(null);
    setDone(`${paymentLabel(kind)} saved.`);
  };

  const removeMethod = async (id: string) => {
    const ok = await saveMethods(methods.filter((m) => m.id !== id));
    if (!ok) return;
    setDone("Payment method removed.");
    setDraft(null);
  };

  const needsUpi =
    draft &&
    (draft.kind === "upi" || draft.kind === "gpay" || draft.kind === "phonepe");
  const needsBank =
    draft && isBankPayoutKind(draft.kind);
  const needsQr = draft?.kind === "erupee";

  return (
    <UserShell title="Payment methods">
      <BackLink href={portalHref("app", "/profile")} label="Profile" />
      <div className="space-y-4">
        <p className="text-[13px] leading-relaxed text-ink-soft">
          Choose how you receive INR. Tap an option to add or update details.
        </p>

        {!draft ? (
          <ul className="overflow-hidden rounded-2xl border border-line bg-bg-elevated">
            {PAYMENT_OPTIONS.map((option, index) => {
              const saved = byKind.get(option.kind);
              const Icon = OPTION_ICONS[option.kind];
              return (
                <li key={option.kind}>
                  <button
                    type="button"
                    onClick={() => startAdd(option.kind)}
                    className={cn(
                      "ios-press flex w-full items-center gap-3 px-3.5 py-3.5 text-left",
                      index > 0 && "border-t border-line",
                    )}
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                      <Icon size={18} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="text-[14px] font-semibold text-ink">
                          {option.label}
                        </span>
                        {option.kind === "erupee" ? (
                          <span className="text-[11px] font-medium text-ink-faint">
                            (Upload QR)
                          </span>
                        ) : null}
                        {saved ? (
                          <Check size={14} className="text-accent" />
                        ) : null}
                      </span>
                      <span className="mt-0.5 block truncate text-[12px] text-ink-faint">
                        {saved ? methodSummary(saved) : option.hint}
                      </span>
                    </span>
                    <ChevronRight
                      size={16}
                      className="shrink-0 text-ink-faint"
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}

        {done && !draft ? (
          <p className="text-[13px] font-medium text-success" role="status">
            {done}
          </p>
        ) : null}

        {draft ? (
          <form
            onSubmit={onSaveDraft}
            className="space-y-3.5 rounded-2xl border border-line bg-bg-elevated p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
                  Receiving option
                </p>
                <p className="font-display text-[17px] font-semibold text-ink">
                  {paymentLabel(draft.kind)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="rounded-full px-3 py-1.5 text-[13px] font-semibold text-ink-soft"
              >
                Back
              </button>
            </div>

            {needsUpi ? (
              <Field label="UPI ID" error={error || undefined}>
                <Input
                  value={draft.upiId}
                  onChange={(e) =>
                    setDraft({ ...draft, upiId: e.target.value })
                  }
                  placeholder="name@upi"
                  autoComplete="off"
                />
              </Field>
            ) : null}

            {needsQr ? (
              <div>
                <p className="text-[12px] font-semibold uppercase tracking-wide text-ink-soft">
                  Upload eRupee QR
                </p>
                <p className="mt-1 text-[12px] text-ink-faint">
                  Clear photo of your Digital eRupee QR code.
                </p>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => onPickQr(e.target.files?.[0] ?? null)}
                />
                {draft.qrDataUrl ? (
                  <div className="relative mt-2 overflow-hidden rounded-xl border border-line">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={draft.qrDataUrl}
                      alt="eRupee QR"
                      className="mx-auto max-h-48 object-contain"
                    />
                    <button
                      type="button"
                      onClick={() => setDraft({ ...draft, qrDataUrl: "" })}
                      className="absolute right-2 top-2 rounded-full bg-navy/80 p-1.5 text-white"
                    >
                      <X size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="flex w-full items-center justify-center gap-2 border-t border-line py-2.5 text-[13px] font-semibold text-accent"
                    >
                      <ImagePlus size={15} /> Change photo
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => fileRef.current?.click()}
                    className="ios-press mt-2 flex h-32 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-accent/40 bg-accent-soft/40 text-[13px] font-semibold text-ink"
                  >
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent text-navy">
                      <ImagePlus size={20} />
                    </span>
                    {busy ? "Processing…" : "Upload QR photo"}
                    <span className="text-[11px] font-medium text-ink-faint">
                      JPG or PNG
                    </span>
                  </button>
                )}
                {error ? (
                  <p className="mt-2 text-[12px] font-medium text-danger">
                    {error}
                  </p>
                ) : null}
              </div>
            ) : null}

            {needsBank ? (
              <>
                <Field label="Account holder" error={error || undefined}>
                  <Input
                    value={draft.holderName}
                    onChange={(e) =>
                      setDraft({ ...draft, holderName: e.target.value })
                    }
                    placeholder="Name on the account"
                  />
                </Field>
                <Field label="Account number">
                  <Input
                    value={draft.accountNumber}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        accountNumber: e.target.value.replace(/[^\d]/g, ""),
                      })
                    }
                    inputMode="numeric"
                    placeholder="9–18 digits"
                  />
                </Field>
                <Field label="IFSC">
                  <Input
                    value={draft.ifsc}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        ifsc: e.target.value.toUpperCase(),
                      })
                    }
                    placeholder="HDFC0001234"
                    autoCapitalize="characters"
                  />
                </Field>
                <Field label="Bank name">
                  <Input
                    value={draft.bankName}
                    onChange={(e) =>
                      setDraft({ ...draft, bankName: e.target.value })
                    }
                    placeholder="HDFC Bank"
                  />
                </Field>
              </>
            ) : null}

            {!needsQr && error ? (
              <p className="text-[13px] font-medium text-danger">{error}</p>
            ) : null}

            <Button
              type="submit"
              className="h-12 w-full text-[14px]"
              disabled={busy}
            >
              Save {paymentLabel(draft.kind)}
            </Button>

            {byKind.has(draft.kind) ? (
              <Button
                type="button"
                variant="danger"
                className="h-11 w-full text-[13px]"
                onClick={() => {
                  const row = byKind.get(draft.kind);
                  if (row) removeMethod(row.id);
                }}
              >
                <Trash2 size={15} /> Remove this method
              </Button>
            ) : null}
          </form>
        ) : null}
      </div>
    </UserShell>
  );
}
