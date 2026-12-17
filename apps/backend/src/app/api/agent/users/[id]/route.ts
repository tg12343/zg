import { jsonErr, jsonOk } from "@/lib/api/http";
import { AGENT_USER_COLS, mapAgentUser } from "@/lib/agent-users";
import { isSession, requireAgent } from "@/lib/auth/require-agent";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

type Body = {
  name?: string;
  status?: "active" | "locked";
  deltaUsdt?: number;
  deltaInr?: number;
  balanceUsdt?: number;
  balanceInr?: number;
  withdrawalLimitUsdt?: number | null;
};

async function loadScopedUser(
  session: { sub: string; role: string },
  id: string,
) {
  const db = getAdminDb();
  let fetch = db
    .from("users")
    .select(AGENT_USER_COLS)
    .eq("id", id)
    .eq("role", "user");
  if (session.role === "agent") {
    fetch = fetch.eq("agent_id", session.sub);
  }
  return fetch.maybeSingle();
}

export async function GET(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await requireAgent(req);
  if (!isSession(session)) return session;

  const { id } = await ctx.params;
  if (!id) return jsonErr("Missing user id.");

  const db = getAdminDb();
  const { data: existing, error } = await loadScopedUser(session, id);
  if (error) {
    console.error("[agent/users/get]", error.message);
    return jsonErr("Failed to load user.", 500);
  }
  if (!existing) return jsonErr("User not found.", 404);

  const { data: audits } = await db
    .from("audits")
    .select("id, action, meta, actor_role, created_at")
    .or(`meta.eq.${id},meta.ilike.%${id}%`)
    .order("created_at", { ascending: false })
    .limit(40);

  const user = mapAgentUser(existing as Record<string, unknown>);

  return jsonOk({
    user,
    activity: (audits || []).map((a) => ({
      id: String(a.id),
      action: String(a.action || ""),
      meta: a.meta ? String(a.meta) : "",
      actorRole: a.actor_role ? String(a.actor_role) : "",
      createdAt: String(a.created_at || ""),
    })),
  });
}

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await requireAgent(req);
  if (!isSession(session)) return session;

  const { id } = await ctx.params;
  if (!id) return jsonErr("Missing user id.");

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return jsonErr("Invalid JSON body.");
  }

  const db = getAdminDb();
  const { data: existing, error: fetchErr } = await loadScopedUser(session, id);
  if (fetchErr) {
    console.error("[agent/users/patch]", fetchErr.message);
    return jsonErr("Failed to load user.", 500);
  }
  if (!existing) return jsonErr("User not found.", 404);

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (typeof body.name === "string") {
    patch.name = body.name.trim().slice(0, 80);
  }
  if (body.status === "active" || body.status === "locked") {
    patch.status = body.status;
  }
  if (body.withdrawalLimitUsdt !== undefined) {
    const lim = body.withdrawalLimitUsdt;
    patch.withdrawal_limit_usdt =
      lim === null || lim === undefined ? null : Math.max(0, Number(lim));
  }

  const curUsdt = Number(existing.balance_usdt || 0);
  const curInr = Number(existing.balance_inr || 0);
  let nextUsdt = curUsdt;
  let nextInr = curInr;

  if (typeof body.balanceUsdt === "number" && Number.isFinite(body.balanceUsdt)) {
    nextUsdt = Math.max(0, body.balanceUsdt);
  } else if (
    typeof body.deltaUsdt === "number" &&
    Number.isFinite(body.deltaUsdt)
  ) {
    nextUsdt = Math.max(0, +(curUsdt + body.deltaUsdt).toFixed(6));
  }

  if (typeof body.balanceInr === "number" && Number.isFinite(body.balanceInr)) {
    nextInr = Math.max(0, body.balanceInr);
  } else if (
    typeof body.deltaInr === "number" &&
    Number.isFinite(body.deltaInr)
  ) {
    nextInr = Math.max(0, +(curInr + body.deltaInr).toFixed(2));
  }

  if (nextUsdt !== curUsdt) patch.balance_usdt = nextUsdt;
  if (nextInr !== curInr) patch.balance_inr = nextInr;

  const { data: updated, error } = await db
    .from("users")
    .update(patch)
    .eq("id", id)
    .select(AGENT_USER_COLS)
    .single();

  if (error) {
    console.error("[agent/users/patch]", error.message);
    return jsonErr("Update failed.", 500);
  }

  await db.from("audits").insert({
    actor_id: session.sub,
    actor_role: session.role,
    action: "agent:user:update",
    meta: id,
  });

  return jsonOk({ user: mapAgentUser(updated as Record<string, unknown>) });
}
