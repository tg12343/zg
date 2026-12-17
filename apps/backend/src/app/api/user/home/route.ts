import { jsonErr, jsonOk } from "@/lib/api/http";
import { getSessionFromRequest } from "@/lib/auth/session";
import { getPlatformSettings } from "@/lib/platform-settings";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

function dayKey(iso: string) {
  return String(iso || "").slice(0, 10);
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function sumActivity(
  deposits: { amount_usdt: number | string; status: string; created_at: string }[],
  sells: {
    amount_usdt: number | string;
    amount_inr: number | string;
    status: string;
    created_at: string;
  }[],
  rate: number,
  todayOnly: boolean,
) {
  const today = todayKey();
  const deps = deposits.filter((d) => {
    if (d.status === "rejected") return false;
    if (todayOnly && dayKey(d.created_at) !== today) return false;
    return true;
  });
  const completedSells = sells.filter((o) => {
    if (o.status !== "completed") return false;
    if (todayOnly && dayKey(o.created_at) !== today) return false;
    return true;
  });
  // Count open/paid sells as txn activity for "txns" but volume from completed only for settled INR
  const activeSells = sells.filter((o) => {
    if (todayOnly && dayKey(o.created_at) !== today) return false;
    return ["open", "paid", "completed", "disputed"].includes(o.status);
  });

  const volumeUsdt =
    deps.reduce((s, d) => s + Number(d.amount_usdt || 0), 0) +
    completedSells.reduce((s, o) => s + Number(o.amount_usdt || 0), 0);

  const volumeInr = completedSells.reduce((s, o) => {
    const inr = Number(o.amount_inr);
    if (Number.isFinite(inr) && inr > 0) return s + inr;
    return s + Number(o.amount_usdt || 0) * rate;
  }, 0);

  const approvedUsdt = deps
    .filter((d) => d.status === "approved" || d.status === "completed")
    .reduce((s, d) => s + Number(d.amount_usdt || 0), 0);

  return {
    volumeUsdt: +volumeUsdt.toFixed(6),
    volumeInr: +volumeInr.toFixed(2),
    txnCount: deps.length + activeSells.length,
    depositsUsdt: +approvedUsdt.toFixed(6),
    sellsUsdt: +completedSells
      .reduce((s, o) => s + Number(o.amount_usdt || 0), 0)
      .toFixed(6),
  };
}

export async function GET(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await getSessionFromRequest(req);
  if (!session) return jsonErr("Not authenticated.", 401);
  if (session.role !== "user") return jsonErr("Forbidden.", 403);

  const db = getAdminDb();
  const platform = await getPlatformSettings();

  const { data: me, error: meErr } = await db
    .from("users")
    .select(
      "id, name, invite_code, balance_usdt, balance_inr, status",
    )
    .eq("id", session.sub)
    .maybeSingle();

  if (meErr || !me) return jsonErr("Account not found.", 404);

  const invite = String(me.invite_code || "");

  const [depRes, sellRes, teamRes] = await Promise.all([
    db
      .from("deposits")
      .select("amount_usdt, status, created_at")
      .eq("user_id", session.sub)
      .order("created_at", { ascending: false })
      .limit(200),
    db
      .from("sell_orders")
      .select("amount_usdt, amount_inr, status, created_at")
      .eq("user_id", session.sub)
      .order("created_at", { ascending: false })
      .limit(200),
    invite
      ? db
          .from("users")
          .select("id")
          .eq("role", "user")
          .ilike("referred_by", invite)
          .limit(500)
      : Promise.resolve({ data: [] as { id: string }[], error: null }),
  ]);

  const teamIds = (teamRes.data || []).map((t) => String(t.id));
  let teamDepositedUsdt = 0;
  if (teamIds.length > 0) {
    const { data: teamDeps } = await db
      .from("deposits")
      .select("amount_usdt, status")
      .in("user_id", teamIds)
      .in("status", ["approved", "completed", "pending"]);
    teamDepositedUsdt = (teamDeps || [])
      .filter((d) => d.status !== "rejected")
      .reduce((s, d) => s + Number(d.amount_usdt || 0), 0);
  }

  const pct = platform.teamCommissionPercent;
  const teamEarnedUsdt = +((teamDepositedUsdt * pct) / 100).toFixed(4);

  const deposits = depRes.data || [];
  const sells = sellRes.data || [];
  const rate = platform.usdtInrRate;

  return jsonOk({
    rate,
    balanceUsdt: Number(me.balance_usdt || 0),
    balanceInr: Number(me.balance_inr || 0),
    inviteCode: invite,
    team: {
      members: teamIds.length,
      depositedUsdt: +teamDepositedUsdt.toFixed(6),
      earnedUsdt: teamEarnedUsdt,
      commissionPercent: pct,
    },
    today: sumActivity(deposits, sells, rate, true),
    allTime: sumActivity(deposits, sells, rate, false),
  });
}
