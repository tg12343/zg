import { jsonErr, jsonOk } from "@/lib/api/http";
import { isSession, requireAgent } from "@/lib/auth/require-agent";
import {
  SELL_ORDER_COLS,
  mapSellOrder,
  type SellOrderRow,
} from "@/lib/sell-orders";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function GET(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await requireAgent(req);
  if (!isSession(session)) return session;
  if (session.role !== "agent") {
    return jsonErr("Agent session required.", 403);
  }

  const url = new URL(req.url);
  const status = url.searchParams.get("status") || "all";

  const db = getAdminDb();
  let query = db
    .from("sell_orders")
    .select(
      `${SELL_ORDER_COLS}, users:user_id ( name, phone )`,
    )
    .eq("agent_id", session.sub)
    .order("created_at", { ascending: false })
    .limit(100);

  if (status !== "all") {
    query = query.eq("status", status);
  }

  const { data, error } = await query;
  if (error) {
    console.error("[agent/sell-orders]", error.message);
    if (/relation .*sell_orders/i.test(error.message)) {
      return jsonErr(
        "Missing sell_orders table. Run supabase/SELL_ORDERS.sql.",
        503,
        "MIGRATION_REQUIRED",
      );
    }
    return jsonErr("Failed to load orders.", 500);
  }

  const orders = (data || []).map((row) => {
    const user = row.users as
      | { name?: string; phone?: string }
      | { name?: string; phone?: string }[]
      | null;
    const u = Array.isArray(user) ? user[0] : user;
    return mapSellOrder(row as unknown as SellOrderRow, {
      userName: u?.name,
      userPhone: u?.phone,
    });
  });

  return jsonOk({ orders });
}
