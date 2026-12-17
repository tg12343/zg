import { jsonErr, jsonOk } from "@/lib/api/http";
import { isSession, requireAgent } from "@/lib/auth/require-agent";
import { getPlatformSettings } from "@/lib/platform-settings";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

function dayKey(iso: string) {
  return String(iso || "").slice(0, 10);
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

export async function GET(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await requireAgent(req);
  if (!isSession(session)) return session;
  if (session.role !== "agent") {
    return jsonErr("Agent session required.", 403);
  }

  const db = getAdminDb();
  const platform = await getPlatformSettings();
  const today = todayKey();

  const [agentRes, ordersRes, adsRes, membersRes] = await Promise.all([
    db
      .from("agents")
      .select("id, name, username, status")
      .eq("id", session.sub)
      .maybeSingle(),
    db
      .from("sell_orders")
      .select("id, amount_usdt, amount_inr, status, created_at, updated_at")
      .eq("agent_id", session.sub)
      .order("created_at", { ascending: false })
      .limit(300),
    db
      .from("agent_ads")
      .select("id, title, status")
      .eq("agent_id", session.sub)
      .order("updated_at", { ascending: false })
      .limit(40),
    db
      .from("users")
      .select("id")
      .eq("role", "user")
      .eq("agent_id", session.sub)
      .limit(500),
  ]);

  if (agentRes.error || !agentRes.data) {
    return jsonErr("Agent account not found.", 404);
  }

  const orders = ordersRes.data || [];
  const ads = adsRes.data || [];
  const members = membersRes.data || [];

  const open = orders.filter((o) => o.status === "open" || o.status === "paid");
  const completed = orders.filter((o) => o.status === "completed");
  const cancelled = orders.filter((o) => o.status === "cancelled");
  const disputed = orders.filter((o) => o.status === "disputed");
  const liveAds = ads.filter((a) => a.status === "active");

  const completedToday = completed.filter(
    (o) => dayKey(o.updated_at || o.created_at) === today,
  );
  const openedToday = orders.filter((o) => dayKey(o.created_at) === today);

  const sumUsdt = (rows: { amount_usdt: number | string }[]) =>
    +rows
      .reduce((s, o) => s + Number(o.amount_usdt || 0), 0)
      .toFixed(6);
  const sumInr = (rows: { amount_inr: number | string; amount_usdt: number | string }[]) =>
    +rows
      .reduce((s, o) => {
        const inr = Number(o.amount_inr);
        if (Number.isFinite(inr) && inr > 0) return s + inr;
        return s + Number(o.amount_usdt || 0) * platform.usdtInrRate;
      }, 0)
      .toFixed(2);

  const recent = orders.slice(0, 6).map((o) => ({
    id: o.id as string,
    amountUsdt: Number(o.amount_usdt || 0),
    amountInr: Number(o.amount_inr || 0),
    status: String(o.status),
    createdAt: o.created_at as string,
  }));

  return jsonOk({
    rate: platform.usdtInrRate,
    agent: {
      name: String(agentRes.data.name || "Agent"),
      username: String(agentRes.data.username || ""),
      status: String(agentRes.data.status || "active"),
    },
    counts: {
      open: open.length,
      paid: orders.filter((o) => o.status === "paid").length,
      completed: completed.length,
      cancelled: cancelled.length,
      disputed: disputed.length,
      members: members.length,
      liveAds: liveAds.length,
      ads: ads.length,
    },
    today: {
      completed: completedToday.length,
      opened: openedToday.length,
      volumeUsdt: sumUsdt(completedToday),
      volumeInr: sumInr(completedToday),
    },
    allTime: {
      completed: completed.length,
      volumeUsdt: sumUsdt(completed),
      volumeInr: sumInr(completed),
      orders: orders.length,
    },
    recent,
  });
}
