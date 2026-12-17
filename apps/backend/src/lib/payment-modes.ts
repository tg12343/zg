export type PaymentModeId =
  | "upi"
  | "erupee"
  | "cash_bank"
  | "imps"
  | "gpay"
  | "phonepe";

export const PAYMENT_MODE_IDS: PaymentModeId[] = [
  "upi",
  "gpay",
  "phonepe",
  "imps",
  "cash_bank",
  "erupee",
];

const LABELS: Record<PaymentModeId, string> = {
  upi: "UPI",
  gpay: "Google Pay",
  phonepe: "PhonePe",
  imps: "IMPS",
  cash_bank: "Cash bank",
  erupee: "eRupee",
};

const ALIASES: Record<string, PaymentModeId> = {
  upi: "upi",
  gpay: "gpay",
  "google pay": "gpay",
  phonepe: "phonepe",
  imps: "imps",
  "bank transfer": "imps",
  cash_bank: "cash_bank",
  "cash bank": "cash_bank",
  "cash deposit to bank": "cash_bank",
  erupee: "erupee",
  "digital erupee": "erupee",
};

export function parsePaymentModes(
  raw: string | string[] | null | undefined,
): PaymentModeId[] {
  const parts = Array.isArray(raw)
    ? raw.map(String)
    : String(raw || "")
        .split(/[,|;/]+/)
        .map((p) => p.trim())
        .filter(Boolean);

  const out: PaymentModeId[] = [];
  for (const part of parts) {
    const lower = part.toLowerCase().replace(/_/g, " ").trim();
    const id = (PAYMENT_MODE_IDS as string[]).includes(part)
      ? (part as PaymentModeId)
      : ALIASES[lower];
    if (id && !out.includes(id)) out.push(id);
  }
  return out;
}

export function serializePaymentModes(ids: PaymentModeId[]): string {
  return ids.join(",");
}

export function formatPaymentModes(ids: PaymentModeId[]): string {
  return ids.map((id) => LABELS[id] || id).join(" · ");
}
