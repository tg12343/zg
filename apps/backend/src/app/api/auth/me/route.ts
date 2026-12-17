import { jsonErr, jsonOk } from "@/lib/api/http";
import { needsProfileSetup } from "@/lib/auth/pending-phone";
import { getSessionFromRequest } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getAdminDb } from "@/lib/supabase/admin";

export async function GET(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }

  const session = await getSessionFromRequest(req);
  if (!session) return jsonErr("Not authenticated.", 401);

  const db = getAdminDb();

  if (session.role === "agent") {
    const { data: agent, error } = await db
      .from("agents")
      .select("id, username, name, status, invite_code")
      .eq("id", session.sub)
      .maybeSingle();
    if (error || !agent) return jsonErr("Agent not found.", 404);
    if (agent.status === "locked") return jsonErr("Account locked.", 403);
    return jsonOk({
      id: agent.id,
      phone: agent.username || "",
      username: agent.username,
      name: agent.name,
      role: "agent" as const,
      inviteCode: agent.invite_code,
      balanceUsdt: 0,
      balanceInr: 0,
      avatarUrl: "/brand/agent-mark.svg",
      needsSetup: false,
    });
  }

  if (session.role === "superadmin") {
    const { data: admin, error } = await db
      .from("admins")
      .select("id, username, name, status")
      .eq("id", session.sub)
      .maybeSingle();
    if (error || !admin) return jsonErr("Admin not found.", 404);
    if (admin.status === "locked") return jsonErr("Account locked.", 403);
    return jsonOk({
      id: admin.id,
      phone: admin.username || "",
      username: admin.username,
      name: admin.name,
      role: "superadmin" as const,
      inviteCode: "",
      balanceUsdt: 0,
      balanceInr: 0,
      needsSetup: false,
    });
  }

  const { data: user, error } = await db
    .from("users")
    .select(
      "id, phone, name, role, status, invite_code, balance_usdt, balance_inr, email, bank, withdrawal_limit_usdt, avatar_url, payment_methods, mpin_hash",
    )
    .eq("id", session.sub)
    .maybeSingle();

  if (error || !user) return jsonErr("User not found.", 404);
  if (user.status === "locked") return jsonErr("Account locked.", 403);

  return jsonOk({
    id: user.id,
    phone: user.phone,
    name: user.name,
    role: "user" as const,
    inviteCode: user.invite_code,
    balanceUsdt: Number(user.balance_usdt),
    balanceInr: Number(user.balance_inr),
    email: user.email,
    bank: user.bank,
    withdrawalLimitUsdt: user.withdrawal_limit_usdt
      ? Number(user.withdrawal_limit_usdt)
      : null,
    avatarUrl: user.avatar_url || undefined,
    paymentMethods: Array.isArray(user.payment_methods)
      ? user.payment_methods
      : [],
    hasMpin: Boolean(user.mpin_hash),
    needsSetup: needsProfileSetup(user),
  });
}
