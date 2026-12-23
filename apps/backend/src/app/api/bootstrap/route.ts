import { jsonErr, jsonOk } from "@/lib/api/http";
import { getSessionFromRequest } from "@/lib/auth/session";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { Role, User } from "@/lib/types";

function mapUser(row: Record<string, unknown>, roleForce?: Role): User {
  const roleRaw = String(row.role || roleForce || "user");
  const role = (roleRaw === "admin" ? "agent" : roleRaw) as Role;
  return {
    id: String(row.id),
    phone: String(row.phone || row.username || ""),
    password: "",
    name: String(row.name || ""),
    email: row.email ? String(row.email) : undefined,
    username: row.username ? String(row.username) : undefined,
    role: roleForce || role,
    inviteCode: String(row.invite_code || ""),
    referredBy: row.referred_by ? String(row.referred_by) : undefined,
    agentId: row.agent_id ? String(row.agent_id) : undefined,
    balanceUsdt: Number(row.balance_usdt || 0),
    balanceInr: Number(row.balance_inr || 0),
    status: (row.status as "active" | "locked") || "active",
    createdAt: String(row.created_at || new Date().toISOString()),
    bank: (row.bank as User["bank"]) || undefined,
    paymentMethods: Array.isArray(row.payment_methods)
      ? (row.payment_methods as User["paymentMethods"])
      : [],
    avatarUrl: row.avatar_url ? String(row.avatar_url) : undefined,
    withdrawalLimitUsdt: row.withdrawal_limit_usdt
      ? Number(row.withdrawal_limit_usdt)
      : undefined,
    mpin: row.mpin_hash ? "****" : undefined,
  };
}

function mapAgent(row: Record<string, unknown>): User {
  const user = mapUser(
    {
      ...row,
      phone: row.username,
      invite_code: row.invite_code,
    },
    "agent",
  );
  return {
    ...user,
    username: row.username ? String(row.username) : user.username,
    avatarUrl: "/brand/agent-mark.svg",
  };
}

function mapAdmin(row: Record<string, unknown>): User {
  return mapUser(
    {
      ...row,
      phone: row.username,
      invite_code: "",
    },
    "superadmin",
  );
}

const userCols =
  "id, phone, name, email, role, invite_code, referred_by, agent_id, balance_usdt, balance_inr, status, created_at, bank, payment_methods, avatar_url, mpin_hash, withdrawal_limit_usdt";

export async function GET(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }

  const session = await getSessionFromRequest(req);
  if (!session) return jsonErr("Not authenticated.", 401);

  const db = getAdminDb();

  if (session.role === "superadmin") {
    const [usersRes, agentsRes, adminsRes] = await Promise.all([
      db.from("users").select(userCols).order("created_at", { ascending: false }).limit(500),
      db
        .from("agents")
        .select("id, username, name, invite_code, status, created_at")
        .order("created_at", { ascending: false })
        .limit(200),
      db
        .from("admins")
        .select("id, username, name, status, created_at")
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

    if (usersRes.error) {
      console.error("[bootstrap]", usersRes.error.message);
      return jsonErr("Failed to load users.", 500);
    }

    const users = (usersRes.data || []).map((u) =>
      mapUser(u as Record<string, unknown>, "user"),
    );
    const agents = (agentsRes.data || []).map((a) =>
      mapAgent(a as Record<string, unknown>),
    );
    const admins = (adminsRes.data || []).map((a) =>
      mapAdmin(a as Record<string, unknown>),
    );

    return jsonOk({
      me: admins.find((a) => a.id === session.sub) || null,
      users: [...admins, ...agents, ...users],
    });
  }

  if (session.role === "agent") {
    const [agentRes, usersRes] = await Promise.all([
      db
        .from("agents")
        .select("id, username, name, invite_code, status, created_at")
        .eq("id", session.sub)
        .maybeSingle(),
      db
        .from("users")
        .select(userCols)
        .eq("agent_id", session.sub)
        .order("created_at", { ascending: false })
        .limit(500),
    ]);

    if (usersRes.error) {
      console.error("[bootstrap]", usersRes.error.message);
      return jsonErr("Failed to load users.", 500);
    }

    const me = agentRes.data
      ? mapAgent(agentRes.data as Record<string, unknown>)
      : null;
    const users = (usersRes.data || []).map((u) =>
      mapUser(u as Record<string, unknown>, "user"),
    );

    return jsonOk({
      me,
      users: me ? [me, ...users] : users,
    });
  }

  const { data: me, error } = await db
    .from("users")
    .select(userCols)
    .eq("id", session.sub)
    .maybeSingle();

  if (error || !me) return jsonErr("User not found.", 404);

  const { data: team } = await db
    .from("users")
    .select(userCols)
    .ilike("referred_by", String(me.invite_code || ""))
    .limit(100);

  const mapped = [
    mapUser(me as Record<string, unknown>, "user"),
    ...(team || []).map((u) => mapUser(u as Record<string, unknown>, "user")),
  ];

  return jsonOk({ me: mapped[0], users: mapped });
}
