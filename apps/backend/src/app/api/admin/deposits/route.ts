import { jsonErr, jsonOk } from "@/lib/api/http";
import { isSession, requireAdmin } from "@/lib/auth/require-admin";
import {
  DEPOSIT_COLS,
  mapDeposit,
  type DepositRow,
} from "@/lib/deposits";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function GET(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await requireAdmin(req);
  if (!isSession(session)) return session;

  const url = new URL(req.url);
  const status = url.searchParams.get("status") || "pending";

  const db = getAdminDb();
  let query = db
    .from("deposits")
    .select(`${DEPOSIT_COLS}, users:user_id ( id, name, phone, agent_id )`)
    .order("created_at", { ascending: false })
    .limit(200);

  if (status !== "all") {
    query = query.eq("status", status);
  }

  const [{ data, error }, pendingRes] = await Promise.all([
    query,
    db
      .from("deposits")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending"),
  ]);
  if (error) {
    console.error("[admin/deposits]", error.message);
    return jsonErr("Failed to load deposits.", 500);
  }

  const deposits = (data || []).map((row) =>
    mapDeposit(row as unknown as DepositRow),
  );
  return jsonOk({
    deposits,
    pendingCount: pendingRes.count ?? 0,
  });
}
