import { jsonErr, jsonOk } from "@/lib/api/http";
import { AD_COLS, mapAd, type AdRow } from "@/lib/ads";
import {
  DISPLAY_ORDER_ACTION,
  displayOrderMeta,
  readDisplayOrderOverrides,
} from "@/lib/display-orders";
import { hashPassword } from "@/lib/auth/password";
import { isSession, requireAdmin } from "@/lib/auth/require-admin";
import {
  mapSellOrder,
  querySellOrders,
  type SellOrderRow,
} from "@/lib/sell-orders";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function GET(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await requireAdmin(req);
  if (!isSession(session)) return session;

  const { id } = await ctx.params;
  if (!id) return jsonErr("Missing agent id.");

  const db = getAdminDb();
  let agent: {
    id: string;
    username: string;
    name: string;
    status: string;
    created_at: string;
    display_order_count?: number | null;
  } | null = null;
  let error: { message: string } | null = null;
  {
    const primary = await db
      .from("agents")
      .select("id, username, name, status, created_at, display_order_count")
      .eq("id", id)
      .maybeSingle();
    agent = primary.data;
    error = primary.error;
    if (error && /display_order_count/i.test(error.message)) {
      const fallback = await db
        .from("agents")
        .select("id, username, name, status, created_at")
        .eq("id", id)
        .maybeSingle();
      agent = fallback.data;
      error = fallback.error;
    }
  }

  if (error || !agent) return jsonErr("Agent not found.", 404);

  const [adRes, membersRes, ordersRes, auditsByActor, auditsByMeta, volumeRes] =
    await Promise.all([
      db
        .from("agent_ads")
        .select(AD_COLS)
        .eq("agent_id", id)
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      db
        .from("users")
        .select(
          "id, phone, name, status, balance_usdt, balance_inr, created_at, invite_code",
        )
        .eq("role", "user")
        .eq("agent_id", id)
        .order("created_at", { ascending: false })
        .limit(50),
      querySellOrders(
        (cols) =>
          db
            .from("sell_orders")
            .select(cols)
            .eq("agent_id", id)
            .order("created_at", { ascending: false })
            .limit(40),
        "users:user_id ( name, phone )",
      ),
      db
        .from("audits")
        .select("id, actor_id, actor_role, action, meta, created_at")
        .eq("actor_id", id)
        .order("created_at", { ascending: false })
        .limit(30),
      db
        .from("audits")
        .select("id, actor_id, actor_role, action, meta, created_at")
        .eq("meta", agent.username)
        .eq("actor_role", "superadmin")
        .order("created_at", { ascending: false })
        .limit(30),
      db
        .from("sell_orders")
        .select("amount_usdt, amount_inr, status")
        .eq("agent_id", id),
    ]);

  const orders = ((ordersRes.data || []) as Array<SellOrderRow & { users?: unknown }>).map((row) => {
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

  const volumeRows = volumeRes.data || [];
  const overrides = await readDisplayOrderOverrides(db, [id]);
  const columnCount =
    "display_order_count" in agent && agent.display_order_count != null
      ? Number(agent.display_order_count)
      : null;
  const displayOrderCount =
    columnCount != null
      ? columnCount
      : overrides.has(id)
        ? (overrides.get(id) ?? null)
        : null;
  const completed = volumeRows.filter((r) => r.status === "completed");
  const open = volumeRows.filter(
    (r) => r.status === "open" || r.status === "paid",
  );
  const disputed = volumeRows.filter((r) => r.status === "disputed");

  return jsonOk({
    agent: {
      id: agent.id,
      username: agent.username,
      name: agent.name,
      inviteCode: "",
      status: agent.status,
      createdAt: agent.created_at,
      updatedAt: agent.created_at,
    },
    ad: adRes.data
      ? mapAd(adRes.data as AdRow, {
          name: agent.name,
          username: agent.username,
        })
      : null,
    stats: {
      members: (membersRes.data || []).length,
      openOrders: open.length,
      disputedOrders: disputed.length,
      completedOrders: completed.length,
      orderCount: volumeRows.length,
      displayOrderCount,
      completedUsdt: completed.reduce(
        (s, r) => s + Number(r.amount_usdt || 0),
        0,
      ),
      completedInr: completed.reduce(
        (s, r) => s + Number(r.amount_inr || 0),
        0,
      ),
      bookUsdt: (membersRes.data || []).reduce(
        (s, r) => s + Number(r.balance_usdt || 0),
        0,
      ),
      bookInr: (membersRes.data || []).reduce(
        (s, r) => s + Number(r.balance_inr || 0),
        0,
      ),
    },
    members: (membersRes.data || []).map((m) => ({
      id: m.id,
      name: m.name || "",
      phone: m.phone || "",
      status: m.status || "active",
      balanceUsdt: Number(m.balance_usdt || 0),
      balanceInr: Number(m.balance_inr || 0),
      inviteCode: m.invite_code || "",
      createdAt: m.created_at,
    })),
    orders,
    audits: mapAgentActivity([
      ...(auditsByActor.data || []),
      ...(auditsByMeta.data || []),
    ]),
  });
}

function describeAgentAction(action: string, actorRole: string) {
  const map: Record<string, { title: string; by: string }> = {
    "login:agent": { title: "Signed in", by: "Agent" },
    "agent:create": { title: "Desk created", by: "Admin" },
    "agent:password": { title: "Password reset", by: "Admin" },
    "agent:lock": { title: "Account held", by: "Admin" },
    "agent:unlock": { title: "Account released", by: "Admin" },
    "agent:rename": { title: "Name updated", by: "Admin" },
    "agent:user:update": { title: "Updated a member", by: "Agent" },
    "sell:open": { title: "Sell opened", by: "Member" },
    "sell:paid": { title: "Marked INR paid", by: "Agent" },
    "sell:completed": { title: "Sell completed", by: "Member" },
    "agent:display-orders": { title: "Trade count updated", by: "Admin" },
    "sell:cancelled": { title: "Sell cancelled", by: actorRole === "agent" ? "Agent" : "Member" },
    "sell:disputed": { title: "Sell disputed", by: actorRole === "agent" ? "Agent" : "Member" },
    "ad:create": { title: "Ad created", by: "Agent" },
    "ad:update": { title: "Ad updated", by: "Agent" },
    "ad:active": { title: "Ad published", by: "Agent" },
    "ad:paused": { title: "Ad paused", by: "Agent" },
    "ad:deleted": { title: "Ad deleted", by: "Agent" },
  };
  if (map[action]) return map[action];
  return {
    title: action.replace(/:/g, " · "),
    by:
      actorRole === "superadmin"
        ? "Admin"
        : actorRole === "agent"
          ? "Agent"
          : actorRole === "user"
            ? "Member"
            : actorRole || "System",
  };
}

function mapAgentActivity(
  rows: {
    id: string;
    actor_id: string | null;
    actor_role: string | null;
    action: string;
    meta: string | null;
    created_at: string;
  }[],
) {
  const seen = new Set<string>();
  const sorted = [...rows].sort((a, b) =>
    String(b.created_at).localeCompare(String(a.created_at)),
  );

  const out: {
    id: string;
    title: string;
    by: string;
    action: string;
    createdAt: string;
  }[] = [];

  for (const row of sorted) {
    const id = String(row.id);
    if (seen.has(id)) continue;
    seen.add(id);

    const action = String(row.action || "");
    // Skip noisy duplicates: keep one "Signed in" per calendar day.
    if (action === "login:agent") {
      const day = String(row.created_at).slice(0, 10);
      const key = `login:${day}`;
      if (seen.has(key)) continue;
      seen.add(key);
    }

    const { title, by } = describeAgentAction(
      action,
      String(row.actor_role || ""),
    );
    out.push({
      id,
      title,
      by,
      action,
      createdAt: String(row.created_at),
    });
    if (out.length >= 25) break;
  }

  return out;
}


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
  if (!id) return jsonErr("Missing agent id.");

  const body = (await req.json().catch(() => null)) as {
    status?: string;
    password?: string;
    name?: string;
    displayOrderCount?: number | null;
  } | null;

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  const actions: string[] = [];

  if (body?.status !== undefined) {
    const status = String(body.status);
    if (status !== "active" && status !== "locked") {
      return jsonErr("Status must be active or locked.");
    }
    patch.status = status;
    actions.push(`agent:${status === "locked" ? "lock" : "unlock"}`);
  }

  if (body?.name !== undefined) {
    const name = String(body.name || "").trim();
    if (!name) return jsonErr("Name cannot be empty.");
    patch.name = name;
    actions.push("agent:rename");
  }

  if (body?.password !== undefined) {
    const password = String(body.password || "").trim();
    if (password.length < 6) {
      return jsonErr("Password must be at least 6 characters.");
    }
    patch.password_hash = await hashPassword(password);
    actions.push("agent:password");
  }

  if (body?.displayOrderCount !== undefined) {
    if (body.displayOrderCount === null) {
      patch.display_order_count = null;
    } else {
      const count = Number(body.displayOrderCount);
      if (!Number.isInteger(count) || count < 0 || count > 999999) {
        return jsonErr("Trade count must be a whole number from 0 to 999999.");
      }
      patch.display_order_count = count;
    }
    actions.push("agent:display-orders");
  }

  if (actions.length === 0) return jsonErr("Nothing to update.");

  const db = getAdminDb();
  const displayOnly =
    actions.length === 1 && actions[0] === DISPLAY_ORDER_ACTION;
  let data: {
    id: string;
    username: string;
    name: string;
    status: string;
    created_at: string;
  } | null = null;

  if (displayOnly) {
    const current = await db
      .from("agents")
      .select("id, username, name, status, created_at")
      .eq("id", id)
      .maybeSingle();
    data = current.data;
    if (current.error || !data) return jsonErr("Agent not found.", 404);
    if ("display_order_count" in patch) {
      const columnUpdate = await db
        .from("agents")
        .update({
          display_order_count: patch.display_order_count,
          updated_at: patch.updated_at,
        })
        .eq("id", id);
      if (
        columnUpdate.error &&
        !/display_order_count/i.test(columnUpdate.error.message)
      ) {
        console.error("[admin/agents PATCH]", columnUpdate.error.message);
        return jsonErr("Could not update agent.", 500);
      }
    }
  } else {
    const updated = await db
      .from("agents")
      .update(patch)
      .eq("id", id)
      .select("id, username, name, status, created_at")
      .maybeSingle();
    data = updated.data;
    if (updated.error || !data) {
      console.error("[admin/agents PATCH]", updated.error?.message);
      if (updated.error && /display_order_count/i.test(updated.error.message)) {
        return jsonErr(
          "Trade count column missing. Run supabase/AGENT_DISPLAY_ORDERS.sql.",
          503,
          "MIGRATION_REQUIRED",
        );
      }
      return jsonErr("Could not update agent.", 500);
    }
  }

  for (const action of actions) {
    await db.from("audits").insert({
      actor_id: session.sub,
      actor_role: "superadmin",
      action,
      meta:
        action === DISPLAY_ORDER_ACTION
          ? displayOrderMeta(
              id,
              body?.displayOrderCount === undefined
                ? null
                : body.displayOrderCount,
            )
          : data.username,
    });
  }

  return jsonOk({ agent: data });
}
