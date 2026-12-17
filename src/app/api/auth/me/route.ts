import { jsonErr, jsonOk } from "@/lib/api/http";
import { needsProfileSetup } from "@/lib/auth/pending-phone";
import { getSession } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getAdminDb } from "@/lib/supabase/admin";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }

  const session = await getSession();
  if (!session) return jsonErr("Not authenticated.", 401);

  const db = getAdminDb();
  const { data: user, error } = await db
    .from("users")
    .select(
      "id, phone, name, role, status, invite_code, balance_usdt, balance_inr, email, bank, withdrawal_limit_usdt",
    )
    .eq("id", session.sub)
    .maybeSingle();

  if (error || !user) return jsonErr("User not found.", 404);
  if (user.status === "locked") return jsonErr("Account locked.", 403);

  return jsonOk({
    id: user.id,
    phone: user.phone,
    name: user.name,
    role: user.role,
    inviteCode: user.invite_code,
    balanceUsdt: Number(user.balance_usdt),
    balanceInr: Number(user.balance_inr),
    email: user.email,
    bank: user.bank,
    withdrawalLimitUsdt: user.withdrawal_limit_usdt
      ? Number(user.withdrawal_limit_usdt)
      : null,
    needsSetup: needsProfileSetup(user),
  });
}
