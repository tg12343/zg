import { jsonErr, jsonOk } from "@/lib/api/http";
import { isSession, requireAdmin } from "@/lib/auth/require-admin";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function GET(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await requireAdmin(req);
  if (!isSession(session)) return session;

  const db = getAdminDb();
  const [{ data, error }, agentsRes] = await Promise.all([
    db
      .from("users")
      .select(
        "id, phone, name, status, balance_usdt, balance_inr, invite_code, agent_id, created_at",
      )
      .eq("role", "user")
      .order("created_at", { ascending: false })
      .limit(500),
    db.from("agents").select("id, name, username"),
  ]);

  if (error) {
    console.error("[admin/members]", error.message);
    return jsonErr("Failed to load members.", 500);
  }

  const agents = new Map(
    (agentsRes.data || []).map((agent) => [
      String(agent.id),
      {
        name: String(agent.name || ""),
        username: String(agent.username || ""),
      },
    ]),
  );

  const members = (data || []).map((row) => {
    const agent = row.agent_id ? agents.get(String(row.agent_id)) : undefined;
    return {
      id: String(row.id),
      name: String(row.name || ""),
      phone: String(row.phone || ""),
      status: row.status === "locked" ? "locked" : "active",
      balanceUsdt: Number(row.balance_usdt || 0),
      balanceInr: Number(row.balance_inr || 0),
      inviteCode: String(row.invite_code || ""),
      agentName: agent?.name || "",
      agentUsername: agent?.username || "",
      createdAt: String(row.created_at || ""),
    };
  });

  const bookUsdt = members.reduce((sum, member) => sum + member.balanceUsdt, 0);

  return jsonOk({
    members,
    totals: {
      count: members.length,
      active: members.filter((member) => member.status === "active").length,
      bookUsdt: +bookUsdt.toFixed(6),
    },
  });
}
