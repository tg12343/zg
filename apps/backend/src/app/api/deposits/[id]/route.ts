import { jsonErr, jsonOk } from "@/lib/api/http";
import { getSessionFromRequest } from "@/lib/auth/session";
import {
  DEPOSIT_COLS,
  mapDeposit,
  type DepositRow,
} from "@/lib/deposits";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function GET(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await getSessionFromRequest(req);
  if (!session) return jsonErr("Not authenticated.", 401);

  const { id } = await ctx.params;
  if (!id) return jsonErr("Missing deposit id.");

  const db = getAdminDb();
  const { data, error } = await db
    .from("deposits")
    .select(`${DEPOSIT_COLS}, users:user_id ( id, name, phone )`)
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return jsonErr("Deposit not found.", 404);
  const row = data as unknown as DepositRow;

  if (session.role === "user") {
    if (row.user_id !== session.sub) return jsonErr("Forbidden.", 403);
  } else if (session.role !== "superadmin") {
    return jsonErr("Forbidden.", 403);
  }

  return jsonOk({ deposit: mapDeposit(row) });
}
