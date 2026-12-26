import "server-only";

export type SellOrderRow = {
  id: string;
  user_id: string;
  agent_id: string;
  ad_id: string | null;
  amount_usdt: number | string;
  rate: number | string;
  amount_inr: number | string;
  status: string;
  bank_holder: string;
  bank_account: string;
  bank_ifsc: string;
  bank_name: string;
  bank_upi: string | null;
  payment_kind?: string | null;
  created_at: string;
  updated_at: string;
};

export type SellOrderDto = {
  id: string;
  userId: string;
  agentId: string;
  adId: string | null;
  amountUsdt: number;
  rate: number;
  amountInr: number;
  status: "open" | "paid" | "completed" | "cancelled" | "disputed";
  paymentKind?: string;
  paymentLabel?: string;
  bank: {
    holderName: string;
    accountNumber: string;
    ifsc: string;
    bankName: string;
    upiId?: string;
  };
  userName?: string;
  userPhone?: string;
  agentName?: string;
  createdAt: string;
  updatedAt: string;
};

const PAYMENT_LABELS: Record<string, string> = {
  upi: "UPI",
  gpay: "Google Pay",
  phonepe: "PhonePe",
  imps: "IMPS bank",
  neft: "NEFT bank",
  rtgs: "RTGS bank",
  cash_bank: "Cash to bank",
  erupee: "Digital eRupee",
};

export function paymentKindLabel(kind?: string | null) {
  const k = String(kind || "").trim().toLowerCase();
  return PAYMENT_LABELS[k] || (k ? k.toUpperCase() : "Payout");
}

export function inferPaymentKind(row: SellOrderRow) {
  const stored = String(row.payment_kind || "").trim().toLowerCase();
  if (stored) return stored;
  if (row.bank_upi && !row.bank_account) return "upi";
  if (row.bank_account) return "imps";
  if (row.bank_upi) return "upi";
  return "";
}


export type ChatMessageRow = {
  id: string;
  order_id: string;
  sender_role: string;
  sender_id: string;
  body: string;
  attachment_url: string | null;
  created_at: string;
};

export type ChatMessageDto = {
  id: string;
  orderId: string;
  senderRole: "user" | "agent";
  senderId: string;
  body: string;
  attachmentUrl?: string;
  createdAt: string;
};

/** Base columns — always present. payment_kind is selected when available. */
export const SELL_ORDER_COLS =
  "id, user_id, agent_id, ad_id, amount_usdt, rate, amount_inr, status, bank_holder, bank_account, bank_ifsc, bank_name, bank_upi, created_at, updated_at";

export const SELL_ORDER_COLS_WITH_KIND = `${SELL_ORDER_COLS.replace(
  ", created_at",
  ", payment_kind, created_at",
)}`;

export function sellOrderSelect(extra = "", withKind = true) {
  const cols = withKind ? SELL_ORDER_COLS_WITH_KIND : SELL_ORDER_COLS;
  return extra ? `${cols}, ${extra}` : cols;
}

export function missingPaymentKind(message?: string | null) {
  return Boolean(message && /payment_kind/i.test(message));
}

/** Read sell orders with payment_kind, falling back on older databases. */
export async function querySellOrders(
  run: (
    cols: string,
  ) => PromiseLike<{ data: unknown; error: { message: string } | null }>,
  extra = "",
  // Supabase infers row types from literal select strings; the helper takes a
  // dynamic column list, so callers keep the same loose row shape as before.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): Promise<{ data: any; error: { message: string } | null }> {
  const first = await run(sellOrderSelect(extra, true));
  if (!first.error || !missingPaymentKind(first.error.message)) {
    return first as { data: any; error: { message: string } | null };
  }
  return (await run(sellOrderSelect(extra, false))) as {
    data: any;
    error: { message: string } | null;
  };
}

export const CHAT_COLS =
  "id, order_id, sender_role, sender_id, body, attachment_url, created_at";

export function mapSellOrder(
  row: SellOrderRow,
  extras?: {
    userName?: string;
    userPhone?: string;
    agentName?: string;
  },
): SellOrderDto {
  const status = row.status as SellOrderDto["status"];
  const paymentKind = inferPaymentKind(row);
  return {
    id: row.id,
    userId: row.user_id,
    agentId: row.agent_id,
    adId: row.ad_id,
    amountUsdt: Number(row.amount_usdt),
    rate: Number(row.rate),
    amountInr: Number(row.amount_inr),
    status:
      status === "paid" ||
      status === "completed" ||
      status === "cancelled" ||
      status === "disputed"
        ? status
        : "open",
    paymentKind: paymentKind || undefined,
    paymentLabel: paymentKind ? paymentKindLabel(paymentKind) : undefined,
    bank: {
      holderName: row.bank_holder || "",
      accountNumber: row.bank_account || "",
      ifsc: row.bank_ifsc || "",
      bankName: row.bank_name || "",
      upiId: row.bank_upi || undefined,
    },
    userName: extras?.userName,
    userPhone: extras?.userPhone,
    agentName: extras?.agentName,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapChatMessage(row: ChatMessageRow): ChatMessageDto {
  return {
    id: row.id,
    orderId: row.order_id,
    senderRole: row.sender_role === "agent" ? "agent" : "user",
    senderId: row.sender_id,
    body: row.body || "",
    attachmentUrl: row.attachment_url || undefined,
    createdAt: row.created_at,
  };
}
