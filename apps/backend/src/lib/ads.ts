import "server-only";

import {
  formatPaymentModes,
  parsePaymentModes,
  type PaymentModeId,
} from "@/lib/payment-modes";

export type AdRow = {
  id: string;
  agent_id: string;
  title: string;
  body: string;
  price_inr_per_usdt: number | string | null;
  min_usdt: number | string;
  max_usdt: number | string;
  available_usdt?: number | string | null;
  payment_methods: string;
  status: string;
  created_at: string;
  updated_at: string;
};

export type AdDto = {
  id: string;
  agentId: string;
  agentName?: string;
  agentUsername?: string;
  title: string;
  body: string;
  priceInrPerUsdt: number | null;
  minUsdt: number;
  maxUsdt: number;
  availableUsdt: number;
  /** Comma-separated mode ids (storage). */
  paymentMethods: string;
  /** Parsed mode ids for clients. */
  paymentModeIds: PaymentModeId[];
  /** Human labels for feed. */
  paymentMethodsLabel: string;
  status: "active" | "paused";
  createdAt: string;
  updatedAt: string;
};

export const AD_COLS =
  "id, agent_id, title, body, price_inr_per_usdt, min_usdt, max_usdt, available_usdt, payment_methods, status, created_at, updated_at";

export function mapAd(
  row: AdRow,
  agent?: { name?: string; username?: string } | null,
): AdDto {
  const paymentModeIds = parsePaymentModes(row.payment_methods);
  const maxUsdt = Number(row.max_usdt);
  const availableRaw =
    row.available_usdt == null ? maxUsdt : Number(row.available_usdt);
  return {
    id: row.id,
    agentId: row.agent_id,
    agentName: agent?.name,
    agentUsername: agent?.username,
    title: row.title,
    body: row.body || "",
    priceInrPerUsdt:
      row.price_inr_per_usdt == null
        ? null
        : Number(row.price_inr_per_usdt),
    minUsdt: Number(row.min_usdt),
    maxUsdt,
    availableUsdt: Number.isFinite(availableRaw) ? availableRaw : maxUsdt,
    paymentMethods: serializeOrRaw(row.payment_methods, paymentModeIds),
    paymentModeIds,
    paymentMethodsLabel:
      paymentModeIds.length > 0
        ? formatPaymentModes(paymentModeIds)
        : String(row.payment_methods || "").trim(),
    status: row.status === "active" ? "active" : "paused",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function serializeOrRaw(raw: string, ids: PaymentModeId[]) {
  if (ids.length > 0) return ids.join(",");
  return String(raw || "");
}
