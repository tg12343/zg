import { jsonErr, jsonOk } from "@/lib/api/http";
import { isSession, requireAdmin } from "@/lib/auth/require-admin";
import { getPlatformSettings } from "@/lib/platform-settings";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

function startOfTodayIso() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

export async function GET(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await requireAdmin(req);
  if (!isSession(session)) return session;

  const db = getAdminDb();
  const today = startOfTodayIso();

  const [
    membersRes,
    membersActiveRes,
    membersLockedRes,
    agentsRes,
    agentsLockedRes,
    pendingDepRes,
    approvedTodayRes,
    approvedAllRes,
    adsActiveRes,
    sellsOpenRes,
    sellsPaidRes,
    sellsDoneRes,
    sellsDisputedRes,
    recentAuditsRes,
    recentPendingDepsRes,
    recentSellsRes,
  ] = await Promise.all([
    db.from("users").select("id", { count: "exact", head: true }).eq("role", "user"),
    db
      .from("users")
      .select("id", { count: "exact", head: true })
      .eq("role", "user")
      .eq("status", "active"),
    db
      .from("users")
      .select("id", { count: "exact", head: true })
      .eq("role", "user")
      .eq("status", "locked"),
    db.from("agents").select("id", { count: "exact", head: true }),
    db
      .from("agents")
      .select("id", { count: "exact", head: true })
      .eq("status", "locked"),
    db
      .from("deposits")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending"),
    db
      .from("deposits")
      .select("amount_usdt")
      .eq("status", "approved")
      .gte("reviewed_at", today),
    db.from("deposits").select("amount_usdt").eq("status", "approved"),
    db
      .from("agent_ads")
      .select("id", { count: "exact", head: true })
      .eq("status", "active"),
    db
      .from("sell_orders")
      .select("id", { count: "exact", head: true })
      .in("status", ["open", "paid"]),
    db
      .from("sell_orders")
      .select("id", { count: "exact", head: true })
      .eq("status", "paid"),
    db
      .from("sell_orders")
      .select("amount_usdt, amount_inr")
      .eq("status", "completed"),
    db
      .from("sell_orders")
      .select("id", { count: "exact", head: true })
      .eq("status", "disputed"),
    db
      .from("audits")
      .select("id, actor_id, actor_role, action, meta, created_at")
      .order("created_at", { ascending: false })
      .limit(8),
    db
      .from("deposits")
      .select(
        "id, amount_usdt, network, status, created_at, user_phone, users:user_id ( name, phone )",
      )
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(5),
    db
      .from("sell_orders")
      .select(
        "id, amount_usdt, amount_inr, status, created_at, users:user_id ( name ), agents:agent_id ( name )",
      )
      .in("status", ["open", "paid", "disputed"])
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  const sumUsdt = (rows: { amount_usdt?: number | string }[] | null) =>
    (rows || []).reduce((s, r) => s + Number(r.amount_usdt || 0), 0);

  const completed = sellsDoneRes.data || [];
  const completedUsdt = completed.reduce(
    (s, r) => s + Number(r.amount_usdt || 0),
    0,
  );
  const completedInr = completed.reduce(
    (s, r) => s + Number(r.amount_inr || 0),
    0,
  );

  const settings = await getPlatformSettings();

  const pendingDeposits = (recentPendingDepsRes.data || []).map((row) => {
    const user = row.users as
      | { name?: string; phone?: string }
      | { name?: string; phone?: string }[]
      | null;
    const u = Array.isArray(user) ? user[0] : user;
    return {
      id: row.id as string,
      amountUsdt: Number(row.amount_usdt),
      network: row.network as string,
      userName: u?.name || "",
      userPhone: u?.phone || String(row.user_phone || ""),
      createdAt: row.created_at as string,
    };
  });

  const attentionOrders = (recentSellsRes.data || []).map((row) => {
    const user = row.users as { name?: string } | { name?: string }[] | null;
    const agent = row.agents as { name?: string } | { name?: string }[] | null;
    const u = Array.isArray(user) ? user[0] : user;
    const a = Array.isArray(agent) ? agent[0] : agent;
    return {
      id: row.id as string,
      amountUsdt: Number(row.amount_usdt),
      amountInr: Number(row.amount_inr),
      status: row.status as string,
      userName: u?.name || "",
      agentName: a?.name || "",
      createdAt: row.created_at as string,
    };
  });

  const audits = (recentAuditsRes.data || []).map((row) => ({
    id: row.id as string,
    actorId: row.actor_id ? String(row.actor_id) : "",
    actorRole: String(row.actor_role || ""),
    action: String(row.action || ""),
    meta: row.meta ? String(row.meta) : "",
    createdAt: row.created_at as string,
  }));

  return jsonOk({
    generatedAt: new Date().toISOString(),
    settings: {
      usdtInrRate: settings.usdtInrRate,
      minUsdtDeposit: settings.minUsdtDeposit,
      hasTrc20: Boolean(settings.trc20Address),
      hasBep20: Boolean(settings.bep20Address),
    },
    counts: {
      members: membersRes.count ?? 0,
      membersActive: membersActiveRes.count ?? 0,
      membersLocked: membersLockedRes.count ?? 0,
      agents: agentsRes.count ?? 0,
      agentsLocked: agentsLockedRes.count ?? 0,
      pendingDeposits: pendingDepRes.count ?? 0,
      activeAds: adsActiveRes.count ?? 0,
      sellOpen: sellsOpenRes.count ?? 0,
      sellPaid: sellsPaidRes.count ?? 0,
      sellDisputed: sellsDisputedRes.count ?? 0,
      sellCompleted: completed.length,
    },
    volume: {
      depositsApprovedTodayUsdt: +sumUsdt(approvedTodayRes.data).toFixed(4),
      depositsApprovedAllUsdt: +sumUsdt(approvedAllRes.data).toFixed(4),
      sellsCompletedUsdt: +completedUsdt.toFixed(4),
      sellsCompletedInr: +completedInr.toFixed(2),
    },
    queues: {
      pendingDeposits,
      attentionOrders,
    },
    audits,
  });
}
