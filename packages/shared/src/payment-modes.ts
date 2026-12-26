/** P2P ad + member payout modes (same set as profile payment methods). */
export type PaymentModeId =
  | "upi"
  | "erupee"
  | "cash_bank"
  | "imps"
  | "neft"
  | "rtgs"
  | "gpay"
  | "phonepe";

export const PAYMENT_MODES: {
  id: PaymentModeId;
  label: string;
  short: string;
}[] = [
  { id: "upi", label: "UPI", short: "UPI" },
  { id: "gpay", label: "Google Pay", short: "GPay" },
  { id: "phonepe", label: "PhonePe", short: "PhonePe" },
  { id: "imps", label: "IMPS Bank Transfer", short: "IMPS" },
  { id: "neft", label: "NEFT Bank Transfer", short: "NEFT" },
  { id: "rtgs", label: "RTGS Bank Transfer", short: "RTGS" },
  { id: "cash_bank", label: "Cash Deposit to Bank", short: "Cash bank" },
  { id: "erupee", label: "Digital eRupee", short: "eRupee" },
];

const LABEL_ALIASES: Record<string, PaymentModeId> = {
  upi: "upi",
  gpay: "gpay",
  "google pay": "gpay",
  googlepay: "gpay",
  phonepe: "phonepe",
  "phone pe": "phonepe",
  imps: "imps",
  "imps bank transfer": "imps",
  "bank transfer": "imps",
  bank: "imps",
  neft: "neft",
  "neft bank transfer": "neft",
  rtgs: "rtgs",
  "rtgs bank transfer": "rtgs",
  cash_bank: "cash_bank",
  "cash bank": "cash_bank",
  "cash deposit": "cash_bank",
  "cash deposit to bank": "cash_bank",
  erupee: "erupee",
  "digital erupee": "erupee",
  "e-rupee": "erupee",
};

export function isPaymentModeId(value: string): value is PaymentModeId {
  return PAYMENT_MODES.some((m) => m.id === value);
}

export function paymentModeLabel(id: PaymentModeId | string) {
  return PAYMENT_MODES.find((m) => m.id === id)?.label ?? id;
}

export function paymentModeShort(id: PaymentModeId | string) {
  return PAYMENT_MODES.find((m) => m.id === id)?.short ?? id;
}

/** Normalize stored ad payment_methods (kinds and/or free text) → unique mode ids. */
export function parsePaymentModes(raw: string | string[] | null | undefined): PaymentModeId[] {
  const parts = Array.isArray(raw)
    ? raw
    : String(raw || "")
        .split(/[,|;/]+/)
        .map((p) => p.trim())
        .filter(Boolean);

  const out: PaymentModeId[] = [];
  for (const part of parts) {
    const key = part.toLowerCase().replace(/_/g, " ").trim();
    const byId = isPaymentModeId(part) ? part : LABEL_ALIASES[key];
    if (byId && !out.includes(byId)) out.push(byId);
  }
  return out;
}

export function serializePaymentModes(ids: PaymentModeId[]): string {
  return ids.join(",");
}

export function formatPaymentModes(ids: PaymentModeId[]): string {
  return ids.map(paymentModeShort).join(" · ");
}
