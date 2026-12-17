import { jsonErr, jsonOk } from "@/lib/api/http";
import { AD_COLS, mapAd, type AdRow } from "@/lib/ads";
import { getPlatformSettings } from "@/lib/platform-settings";
import { getSessionFromRequest } from "@/lib/auth/session";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function GET(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await getSessionFromRequest(req);
  if (!session) return jsonErr("Not authenticated.", 401);
  if (session.role !== "user") return jsonErr("Forbidden.", 403);

  const db = getAdminDb();
  const { data, error } = await db
    .from("agent_ads")
    .select(
      `${AD_COLS}, agents:agent_id ( id, name, username, status )`,
    )
    .eq("status", "active")
    .order("updated_at", { ascending: false })
    .limit(50);

  if (error) {
    console.error("[ads GET]", error.message);
    if (/relation .*agent_ads/i.test(error.message)) {
      return jsonErr(
        "Missing agent_ads table. Run supabase/AGENT_ADS.sql.",
        503,
        "MIGRATION_REQUIRED",
      );
    }
    return jsonErr("Failed to load ads.", 500);
  }

  const rows = (data || []).filter((row) => {
    const agent = row.agents as
      | { status?: string }
      | { status?: string }[]
      | null;
    const a = Array.isArray(agent) ? agent[0] : agent;
    return a?.status !== "locked";
  });

  const agentIds = [
    ...new Set(
      rows.map((row) => {
        const mapped = row as { agent_id?: string };
        return String(mapped.agent_id || "");
      }).filter(Boolean),
    ),
  ];

  const statsByAgent = new Map<
    string,
    { orders: number; completed: number; completionRate: number }
  >();

  if (agentIds.length > 0) {
    const { data: orderRows } = await db
      .from("sell_orders")
      .select("agent_id, status")
      .in("agent_id", agentIds);

    const bucket = new Map<string, { total: number; completed: number }>();
    for (const row of orderRows || []) {
      const id = String(row.agent_id || "");
      if (!id) continue;
      const cur = bucket.get(id) || { total: 0, completed: 0 };
      cur.total += 1;
      if (row.status === "completed") cur.completed += 1;
      bucket.set(id, cur);
    }
    for (const [id, cur] of bucket) {
      statsByAgent.set(id, {
        orders: cur.total,
        completed: cur.completed,
        completionRate:
          cur.total > 0
            ? Math.round((cur.completed / cur.total) * 10000) / 100
            : 100,
      });
    }
  }

  const platform = await getPlatformSettings();
  const ads = rows.map((row) => {
    const agent = row.agents as
      | { name?: string; username?: string }
      | { name?: string; username?: string }[]
      | null;
    const a = Array.isArray(agent) ? agent[0] : agent;
    const mapped = mapAd(row as unknown as AdRow, a);
    const stats = statsByAgent.get(mapped.agentId) || {
      orders: 0,
      completed: 0,
      completionRate: 100,
    };
    return {
      ...mapped,
      effectiveRate: mapped.priceInrPerUsdt ?? platform.usdtInrRate,
      merchantOrders: stats.orders,
      merchantCompleted: stats.completed,
      completionRate: stats.completionRate,
    };
  });

  return jsonOk({ ads, platformRate: platform.usdtInrRate });
}
