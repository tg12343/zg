import type { PaymentModeId } from "./payment-modes";

export const BANK_PAYOUT_KINDS = ["imps", "neft", "rtgs", "cash_bank"] as const;

export type BankPayoutKind = (typeof BANK_PAYOUT_KINDS)[number];

export function normalizePayoutKind(kind: unknown) {
  return String(kind || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
}

export function isBankPayoutKind(kind: unknown) {
  return (BANK_PAYOUT_KINDS as readonly string[]).includes(
    normalizePayoutKind(kind),
  );
}

/** Exact rail, or any saved bank account against a desk that pays a bank rail. */
export function payoutKindForAd(
  methodKind: unknown,
  adModes: Iterable<string>,
): string {
  const kind = normalizePayoutKind(methodKind);
  const modes = new Set(
    [...adModes].map((mode) => normalizePayoutKind(mode)).filter(Boolean),
  );
  if (kind && modes.has(kind)) return kind;
  if (!isBankPayoutKind(kind)) return "";
  for (const bank of BANK_PAYOUT_KINDS) {
    if (modes.has(bank)) return bank;
  }
  return "";
}

export function methodMatchesAd(
  methodKind: unknown,
  adModes: Iterable<string>,
) {
  return Boolean(payoutKindForAd(methodKind, adModes));
}

export function asPaymentModeId(kind: string): PaymentModeId | null {
  const id = normalizePayoutKind(kind);
  if (
    id === "upi" ||
    id === "gpay" ||
    id === "phonepe" ||
    id === "imps" ||
    id === "neft" ||
    id === "rtgs" ||
    id === "cash_bank" ||
    id === "erupee"
  ) {
    return id;
  }
  return null;
}
