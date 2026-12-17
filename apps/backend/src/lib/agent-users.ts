import type { User } from "@/lib/types";

export const AGENT_USER_COLS =
  "id, phone, name, email, role, invite_code, referred_by, agent_id, balance_usdt, balance_inr, status, created_at, updated_at, bank, withdrawal_limit_usdt, avatar_url, payment_methods";

export function mapAgentUser(row: Record<string, unknown>): User {
  return {
    id: String(row.id),
    phone: String(row.phone || ""),
    password: "",
    name: String(row.name || ""),
    email: row.email ? String(row.email) : undefined,
    role: "user",
    inviteCode: String(row.invite_code || ""),
    referredBy: row.referred_by ? String(row.referred_by) : undefined,
    agentId: row.agent_id ? String(row.agent_id) : undefined,
    balanceUsdt: Number(row.balance_usdt || 0),
    balanceInr: Number(row.balance_inr || 0),
    status: (row.status as "active" | "locked") || "active",
    createdAt: String(row.created_at || new Date().toISOString()),
    bank: (row.bank as User["bank"]) || undefined,
    withdrawalLimitUsdt: row.withdrawal_limit_usdt
      ? Number(row.withdrawal_limit_usdt)
      : undefined,
    avatarUrl: row.avatar_url ? String(row.avatar_url) : undefined,
    paymentMethods: Array.isArray(row.payment_methods)
      ? (row.payment_methods as User["paymentMethods"])
      : undefined,
  };
}
