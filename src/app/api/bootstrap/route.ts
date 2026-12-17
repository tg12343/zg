import { jsonErr, jsonOk } from "@/lib/api/http";
import { getSession } from "@/lib/auth/session";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { Role, User } from "@/lib/types";

function mapUser(row: Record<string, unknown>): User {
  return {
    id: String(row.id),
    phone: String(row.phone),
    password: "",
    name: String(row.name || ""),
    email: row.email ? String(row.email) : undefined,
    role: row.role as Role,
    inviteCode: String(row.invite_code || ""),
    referredBy: row.referred_by ? String(row.referred_by) : undefined,
    balanceUsdt: Number(row.balance_usdt || 0),
    balanceInr: Number(row.balance_inr || 0),
    status: (row.status as "active" | "locked") || "active",
    createdAt: String(row.created_at || new Date().toISOString()),
    bank: (row.bank as User["bank"]) || undefined,
    withdrawalLimitUsdt: row.withdrawal_limit_usdt
      ? Number(row.withdrawal_limit_usdt)
      : undefined,
  };
}

export async function GET() {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }

  const session = await getSession();
  if (!session) return jsonErr("Not authenticated.", 401);

  const db = getAdminDb();
  const isStaff = session.role === "admin" || session.role === "superadmin";

  if (isStaff) {
    const { data: users, error } = await db
      .from("users")
      .select(
        "id, phone, name, email, role, invite_code, referred_by, balance_usdt, balance_inr, status, created_at, bank, withdrawal_limit_usdt",
      )
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) {
      console.error("[bootstrap]", error.message);
      return jsonErr("Failed to load users.", 500);
    }
    return jsonOk({
      me: null,
      users: (users || []).map((u) => mapUser(u as Record<string, unknown>)),
    });
  }

  const { data: me, error } = await db
    .from("users")
    .select(
      "id, phone, name, email, role, invite_code, referred_by, balance_usdt, balance_inr, status, created_at, bank, withdrawal_limit_usdt",
    )
    .eq("id", session.sub)
    .maybeSingle();

  if (error || !me) return jsonErr("User not found.", 404);

  const { data: team } = await db
    .from("users")
    .select(
      "id, phone, name, email, role, invite_code, referred_by, balance_usdt, balance_inr, status, created_at, bank, withdrawal_limit_usdt",
    )
    .eq("referred_by", me.invite_code)
    .limit(100);

  const mapped = [
    mapUser(me as Record<string, unknown>),
    ...(team || []).map((u) => mapUser(u as Record<string, unknown>)),
  ];

  return jsonOk({ me: mapped[0], users: mapped });
}
