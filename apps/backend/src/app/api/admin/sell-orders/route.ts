import { jsonErr, jsonOk } from "@/lib/api/http";
import { isSession, requireAdmin } from "@/lib/auth/require-admin";
import {
  mapSellOrder,
  querySellOrders,
  type SellOrderRow,
} from "@/lib/sell-orders";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function GET(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await requireAdmin(req);
  if (!isSession(session)) return session;

  const url = new URL(req.url);
  const status = url.searchParams.get("status") || "attention";

  const db = getAdminDb();
  const { data, error } = await querySellOrders(
    (cols) => {
      let query = db
        .from("sell_orders")
        .select(cols)
        .order("created_at", { ascending: false })
        .limit(150);
      if (status === "attention") {
        query = query.in("status", ["open", "paid", "disputed"]);
      } else if (status !== "all") {
        query = query.eq("status", status);
      }
      return query;
    },
    "users:user_id ( name, phone ), agents:agent_id ( name, username )",
  );
  if (error) {
    console.error("[admin/sell-orders]", error.message);
    if (/relation .*sell_orders/i.test(error.message)) {
      return jsonErr(
        "Missing sell_orders table. Run supabase/SELL_ORDERS.sql.",
        503,
        "MIGRATION_REQUIRED",
      );
    }
    return jsonErr("Failed to load sell orders.", 500);
  }

  const orders = ((data || []) as Array<SellOrderRow & { users?: unknown; agents?: unknown }>).map((row) => {
    const user = row.users as
      | { name?: string; phone?: string }
      | { name?: string; phone?: string }[]
      | null;
    const agent = row.agents as
      | { name?: string; username?: string }
      | { name?: string; username?: string }[]
      | null;
    const u = Array.isArray(user) ? user[0] : user;
    const a = Array.isArray(agent) ? agent[0] : agent;
    return {
      ...mapSellOrder(row as unknown as SellOrderRow, {
        userName: u?.name,
        userPhone: u?.phone,
        agentName: a?.name,
      }),
      agentUsername: a?.username,
    };
  });

  return jsonOk({ orders });
}
