import type { PaymentMethod, PaymentMethodKind } from "@/lib/types";
import type { PaymentModeId } from "@/lib/payment-modes";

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

export function isBankPayoutKind(kind: PaymentMethodKind) {
  return (
    kind === "imps" ||
    kind === "neft" ||
    kind === "rtgs" ||
    kind === "cash_bank"
  );
}

export function paymentLabel(kind: PaymentMethodKind) {
  return PAYMENT_OPTIONS.find((o) => o.kind === kind)?.label ?? kind;
}

export function isMethodComplete(method: PaymentMethod) {
  if (method.kind === "upi" || method.kind === "gpay" || method.kind === "phonepe") {
    return Boolean(method.upiId?.trim());
  }
  if (method.kind === "erupee") {
    return Boolean(method.qrDataUrl || method.upiId?.trim());
  }
  if (isBankPayoutKind(method.kind)) {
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

/** Profile methods that overlap with an ad’s accepted modes (Binance-style). */
export function matchingPayoutMethods(
  methods: PaymentMethod[] | undefined,
  adModes: PaymentModeId[],
) {
  const set = new Set(adModes);
  return (methods || []).filter(
    (m) => set.has(m.kind as PaymentModeId) && isMethodComplete(m),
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
