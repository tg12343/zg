import "server-only";

export type DepositNetwork = "TRC20" | "BEP20";
export type DepositStatus = "pending" | "approved" | "rejected" | "completed";

export type DepositRow = {
  id: string;
  user_id: string;
  user_phone: string;
  agent_id: string | null;
  amount_usdt: number | string;
  network: DepositNetwork;
  tx_hash: string;
  proof_url: string | null;
  status: DepositStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  note: string | null;
  created_at: string;
  updated_at: string;
  users?: {
    id?: string;
    name?: string | null;
    phone?: string | null;
    agent_id?: string | null;
  } | null;
};

export const DEPOSIT_COLS =
  "id, user_id, user_phone, agent_id, amount_usdt, network, tx_hash, proof_url, status, reviewed_by, reviewed_at, note, created_at, updated_at";

export type DepositMessageRow = {
  id: string;
  deposit_id: string;
  sender_role: string;
  sender_id: string;
  body: string;
  attachment_url: string | null;
  created_at: string;
};

export const DEPOSIT_MESSAGE_COLS =
  "id, deposit_id, sender_role, sender_id, body, attachment_url, created_at";

export function mapDepositMessage(row: DepositMessageRow) {
  return {
    id: row.id,
    depositId: row.deposit_id,
    senderRole: row.sender_role === "admin" ? ("admin" as const) : ("user" as const),
    senderId: row.sender_id,
    body: row.body || "",
    attachmentUrl: row.attachment_url || undefined,
    createdAt: row.created_at,
  };
}

export function mapDeposit(row: DepositRow) {
  const user = row.users;
  return {
    id: row.id,
    userId: row.user_id,
    userPhone: row.user_phone || user?.phone || "",
    userName: user?.name || "",
    agentId: row.agent_id || user?.agent_id || null,
    amountUsdt: Number(row.amount_usdt),
    network: row.network,
    txHash: row.tx_hash,
    proofUrl: row.proof_url || undefined,
    status: row.status,
    reviewedBy: row.reviewed_by,
    reviewedAt: row.reviewed_at,
    note: row.note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Accept any non-empty ref — wallets/exchanges paste different formats. */
export function normalizeTxRef(
  raw: string,
): { ok: true; hash: string } | { ok: false; error: string } {
  const hash = raw.trim();
  if (!hash) return { ok: false, error: "Paste the transaction id / hash." };
  if (hash.length < 6) {
    return { ok: false, error: "Transaction id looks too short." };
  }
  if (hash.length > 200) {
    return { ok: false, error: "Transaction id is too long." };
  }
  return { ok: true, hash };
}
