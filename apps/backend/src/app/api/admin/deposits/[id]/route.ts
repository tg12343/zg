import { jsonErr, jsonOk } from "@/lib/api/http";
import { isSession, requireAdmin } from "@/lib/auth/require-admin";
import {
  DEPOSIT_COLS,
  mapDeposit,
  type DepositRow,
} from "@/lib/deposits";
import { creditReferralCommission } from "@/lib/referrals";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await requireAdmin(req);
  if (!isSession(session)) return session;

  const { id } = await ctx.params;
  if (!id) return jsonErr("Missing deposit id.");

  const body = (await req.json().catch(() => null)) as {
    status?: string;
    note?: string;
  } | null;

  const nextStatus = String(body?.status || "");
  if (nextStatus !== "approved" && nextStatus !== "rejected") {
    return jsonErr("Status must be approved or rejected.");
  }

  const db = getAdminDb();
  const { data: row, error } = await db
    .from("deposits")
    .select(DEPOSIT_COLS)
    .eq("id", id)
    .maybeSingle();

  if (error || !row) return jsonErr("Deposit not found.", 404);
  const deposit = row as DepositRow;

  if (deposit.status !== "pending") {
    return jsonErr("This deposit was already reviewed.");
  }

  const now = new Date().toISOString();
  const note = String(body?.note || "").trim() || null;

  if (nextStatus === "approved") {
    const { data: user, error: userErr } = await db
      .from("users")
      .select("id, balance_usdt, status")
      .eq("id", deposit.user_id)
      .maybeSingle();
    if (userErr || !user) return jsonErr("User not found.", 404);
    if (user.status === "locked") {
      return jsonErr("Cannot credit a locked account.");
    }

    const nextBalance =
      Number(user.balance_usdt || 0) + Number(deposit.amount_usdt);

    const { error: balErr } = await db
      .from("users")
      .update({
        balance_usdt: nextBalance,
        updated_at: now,
      })
      .eq("id", user.id);
    if (balErr) {
      console.error("[admin/deposits approve balance]", balErr.message);
      return jsonErr("Could not credit balance.", 500);
    }
  }

  const { data: updated, error: updErr } = await db
    .from("deposits")
    .update({
      status: nextStatus,
      reviewed_by: session.sub,
      reviewed_at: now,
      note,
      updated_at: now,
    })
    .eq("id", id)
    .eq("status", "pending")
    .select(DEPOSIT_COLS)
    .maybeSingle();

  if (updErr || !updated) {
    console.error("[admin/deposits PATCH]", updErr?.message);
    return jsonErr("Could not update deposit.", 500);
  }

  if (nextStatus === "approved") {
    await creditReferralCommission(db, {
      depositId: deposit.id,
      refereeId: String(deposit.user_id),
      depositUsdt: Number(deposit.amount_usdt),
    });
  }

  await db.from("audits").insert({
    actor_id: session.sub,
    actor_role: session.role,
    action: `deposit:${nextStatus}`,
    meta: id,
  });

  return jsonOk({
    deposit: mapDeposit(updated as DepositRow),
    credited: nextStatus === "approved",
  });
}
