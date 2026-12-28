import type { BankDetails, PaymentMethod, PaymentMethodKind } from "@/lib/types";
import type { PaymentModeId } from "@/lib/payment-modes";
import {
  isBankPayoutKind as sharedIsBankPayoutKind,
  methodMatchesAd,
  normalizePayoutKind,
} from "@zingpay/shared/payout-match";

export const PAYMENT_OPTIONS: {
  kind: PaymentMethodKind;
  label: string;
  hint: string;
}[] = [
  { kind: "upi", label: "UPI", hint: "UPI ID for receiving INR" },
  {
    kind: "erupee",
    label: "Digital eRupee",
    hint: "Upload your eRupee QR",
  },
  {
    kind: "cash_bank",
    label: "Cash Deposit to Bank",
    hint: "Bank details for cash deposit",
  },
  {
    kind: "imps",
    label: "IMPS Bank Transfer",
    hint: "Account for IMPS payouts",
  },
  {
    kind: "neft",
    label: "NEFT Bank Transfer",
    hint: "Account for NEFT payouts",
  },
  {
    kind: "rtgs",
    label: "RTGS Bank Transfer",
    hint: "Account for RTGS payouts",
  },
  { kind: "gpay", label: "Google Pay", hint: "GPay UPI ID" },
  { kind: "phonepe", label: "PhonePe", hint: "PhonePe UPI ID" },
];

export function isBankPayoutKind(kind: PaymentMethodKind | string) {
  return sharedIsBankPayoutKind(kind);
}

export function withBankFallback(
  methods: PaymentMethod[] | undefined,
  bank?: BankDetails | null,
) {
  const list = [...(methods || [])].map((method) => ({
    ...method,
    kind: (normalizePayoutKind(method.kind) || method.kind) as PaymentMethodKind,
  }));
  const hasBank = list.some(
    (method) => isBankPayoutKind(method.kind) && isMethodComplete(method),
  );
  if (
    !hasBank &&
    bank?.accountNumber?.trim() &&
    bank.ifsc?.trim() &&
    bank.holderName?.trim()
  ) {
    list.push({
      id: "bank-fallback",
      kind: "imps",
      holderName: bank.holderName,
      accountNumber: bank.accountNumber,
      ifsc: bank.ifsc,
      bankName: bank.bankName,
      createdAt: "",
    });
  }
  return list;
}

export function paymentLabel(kind: PaymentMethodKind) {
  return PAYMENT_OPTIONS.find((o) => o.kind === kind)?.label ?? kind;
}

export function isMethodComplete(method: PaymentMethod) {
  const kind = normalizePayoutKind(method.kind);
  if (kind === "upi" || kind === "gpay" || kind === "phonepe") {
    return Boolean(method.upiId?.trim());
  }
  if (kind === "erupee") {
    return Boolean(method.qrDataUrl || method.upiId?.trim());
  }
  if (isBankPayoutKind(kind)) {
    return Boolean(
      method.accountNumber?.trim() &&
        method.ifsc?.trim() &&
        method.holderName?.trim(),
    );
  }
  return false;
}

export function primaryPayoutMethod(methods: PaymentMethod[] | undefined) {
  if (!methods?.length) return null;
  return (
    methods.find((m) => m.kind === "imps" && isMethodComplete(m)) ||
    methods.find((m) => m.kind === "neft" && isMethodComplete(m)) ||
    methods.find((m) => m.kind === "rtgs" && isMethodComplete(m)) ||
    methods.find((m) => m.kind === "cash_bank" && isMethodComplete(m)) ||
    methods.find((m) => m.kind === "upi" && isMethodComplete(m)) ||
    methods.find(
      (m) =>
        (m.kind === "gpay" || m.kind === "phonepe") && isMethodComplete(m),
    ) ||
    methods.find((m) => isMethodComplete(m)) ||
    null
  );
}

/** Profile methods that overlap with an ad’s accepted modes. */
export function matchingPayoutMethods(
  methods: PaymentMethod[] | undefined,
  adModes: PaymentModeId[],
) {
  return (methods || []).filter(
    (m) => methodMatchesAd(m.kind, adModes) && isMethodComplete(m),
  );
}

export function methodSummary(method: PaymentMethod) {
  if (method.upiId) return method.upiId;
  if (method.accountNumber) {
    const tail = method.accountNumber.slice(-4);
    return `${method.bankName || "Bank"} · ••••${tail}`;
  }
  if (method.qrDataUrl) return "QR saved";
  return paymentLabel(method.kind);
}
