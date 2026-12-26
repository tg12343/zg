import { jsonErr, jsonOk } from "@/lib/api/http";
import { writeAudit } from "@/lib/audit";
import { getSessionFromRequest } from "@/lib/auth/session";
import {
  mapSellOrder,
  querySellOrders,
  type SellOrderRow,
} from "@/lib/sell-orders";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

async function loadOrder(db: ReturnType<typeof getAdminDb>, id: string) {
  return querySellOrders(
    (cols) =>
      db.from("sell_orders").select(cols).eq("id", id).maybeSingle(),
    "users:user_id ( name, phone ), agents:agent_id ( name )",
  );
}

function canAccess(
  session: { sub: string; role: string },
  order: SellOrderRow,
) {
  if (session.role === "user") return order.user_id === session.sub;
  if (session.role === "agent") return order.agent_id === session.sub;
  if (session.role === "superadmin") return true;
  return false;
}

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
  const db = getAdminDb();
  const { data, error } = await loadOrder(db, id);
  if (error || !data) return jsonErr("Order not found.", 404);

  const row = data as unknown as SellOrderRow & {
    users?: { name?: string; phone?: string } | { name?: string; phone?: string }[];
    agents?: { name?: string } | { name?: string }[];
  };
  if (!canAccess(session, row)) return jsonErr("Forbidden.", 403);

  const user = Array.isArray(row.users) ? row.users[0] : row.users;
  const agent = Array.isArray(row.agents) ? row.agents[0] : row.agents;

  return jsonOk({
    order: mapSellOrder(row, {
      userName: user?.name,
      userPhone: user?.phone,
      agentName: agent?.name,
    }),
  });
}

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await getSessionFromRequest(req);
  if (!session) return jsonErr("Not authenticated.", 401);

  const { id } = await ctx.params;
  const body = (await req.json().catch(() => null)) as {
    status?: string;
  } | null;
  const next = String(body?.status || "");

  const db = getAdminDb();
  const { data, error } = await loadOrder(db, id);
  if (error || !data) return jsonErr("Order not found.", 404);

  const row = data as unknown as SellOrderRow;
  if (!canAccess(session, row)) return jsonErr("Forbidden.", 403);

  const current = row.status;
  let allowed = false;

  // Agent pays INR to member’s UPI/bank, then marks paid.
  if (session.role === "agent" && next === "paid" && current === "open") {
    allowed = true;
  }
  // Member verifies INR landed → complete (USDT debit).
  if (session.role === "user" && next === "completed" && current === "paid") {
    allowed = true;
  }
  // Member says INR not received → dispute.
  if (session.role === "user" && next === "disputed" && current === "paid") {
    allowed = true;
  }
  // Member can cancel while still open (before agent pays).
  if (session.role === "user" && next === "cancelled" && current === "open") {
    allowed = true;
  }
  // Agent can cancel / dispute while open or paid.
  if (
    session.role === "agent" &&
    (next === "cancelled" || next === "disputed") &&
    (current === "open" || current === "paid")
  ) {
    allowed = true;
  }

  if (!allowed) {
    return jsonErr(`Cannot move order from ${current} to ${next}.`);
  }

  if (next === "completed") {
    const { data: user, error: userErr } = await db
      .from("users")
      .select("id, balance_usdt, status")
      .eq("id", row.user_id)
      .maybeSingle();
    if (userErr || !user) return jsonErr("Member account missing.", 500);
    const bal = Number(user.balance_usdt || 0);
    const amt = Number(row.amount_usdt);
    if (bal < amt) {
      return jsonErr("Member balance too low to complete this sell.");
    }
    const { error: debitErr } = await db
      .from("users")
      .update({
        balance_usdt: +(bal - amt).toFixed(6),
        updated_at: new Date().toISOString(),
      })
      .eq("id", row.user_id);
    if (debitErr) {
      console.error("[sell complete debit]", debitErr.message);
      return jsonErr("Could not debit member balance.", 500);
    }
  }

  const { error: updErr } = await db
    .from("sell_orders")
    .update({ status: next, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (updErr) {
    console.error("[sell-orders PATCH]", updErr.message);
    return jsonErr("Could not update order.", 500);
  }

  const { data: updated, error: reloadErr } = await loadOrder(db, id);
  if (reloadErr || !updated) {
    console.error("[sell-orders PATCH reload]", reloadErr?.message);
    return jsonErr("Could not update order.", 500);
  }

  const updatedRow = updated as unknown as SellOrderRow & {
    users?: { name?: string; phone?: string } | { name?: string; phone?: string }[];
    agents?: { name?: string } | { name?: string }[];
  };
  const updatedUser = Array.isArray(updatedRow.users)
    ? updatedRow.users[0]
    : updatedRow.users;
  const updatedAgent = Array.isArray(updatedRow.agents)
    ? updatedRow.agents[0]
    : updatedRow.agents;

  const systemBody =
    next === "paid"
      ? "Agent marked INR paid to your payout method. Please verify you received it."
      : next === "completed"
        ? "Member confirmed INR received. Order complete — USDT deducted."
        : next === "cancelled"
          ? "Order cancelled."
          : next === "disputed"
            ? session.role === "user"
              ? "Member reported INR not received. Order disputed."
              : "Order marked disputed."
            : `Status → ${next}`;

  await db.from("chat_messages").insert({
    order_id: id,
    sender_role: session.role === "agent" ? "agent" : "user",
    sender_id: session.sub,
    body: systemBody,
  });

  await writeAudit(db, {
    actorId: session.sub,
    actorRole: session.role,
    action: `sell:${next}`,
    meta: `${id} · ${Number(row.amount_usdt)} USDT · ${current}→${next}`,
  });

  return jsonOk({
    order: mapSellOrder(updatedRow, {
      userName: updatedUser?.name,
      userPhone: updatedUser?.phone,
      agentName: updatedAgent?.name,
    }),
  });
}
