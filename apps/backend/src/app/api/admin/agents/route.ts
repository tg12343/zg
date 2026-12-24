import { jsonErr, jsonOk } from "@/lib/api/http";
import { hashPassword } from "@/lib/auth/password";
import { getSessionFromRequest } from "@/lib/auth/session";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

function leftoverAgentCode() {
  return `AG${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
}

export async function GET(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await getSessionFromRequest(req);
  if (!session || session.role !== "superadmin") {
    return jsonErr("Forbidden.", 403);
  }

  const db = getAdminDb();
  const { data, error } = await db
    .from("agents")
    .select("id, username, name, status, created_at")
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    console.error("[admin/agents]", error.message);
    return jsonErr("Failed to list agents.", 500);
  }

  const agents = data || [];
  const ids = agents.map((a) => a.id as string);
  if (ids.length === 0) return jsonOk({ agents: [] });

  const [adsRes, sellsRes, membersRes] = await Promise.all([
    db
      .from("agent_ads")
      .select("agent_id, title, status, updated_at")
      .in("agent_id", ids),
    db
      .from("sell_orders")
      .select("agent_id, status")
      .in("agent_id", ids)
      .in("status", ["open", "paid", "disputed"]),
    db
      .from("users")
      .select("agent_id")
      .eq("role", "user")
      .in("agent_id", ids),
  ]);

  const adByAgent = new Map<
    string,
    { title: string; status: string; updatedAt: string }
  >();
  for (const row of adsRes.data || []) {
    const aid = String(row.agent_id);
    const prev = adByAgent.get(aid);
    const updatedAt = String(row.updated_at || "");
    if (!prev || updatedAt > prev.updatedAt) {
      adByAgent.set(aid, {
        title: String(row.title || ""),
        status: String(row.status || "paused"),
        updatedAt,
      });
    }
  }

  const openByAgent = new Map<string, number>();
  for (const row of sellsRes.data || []) {
    const aid = String(row.agent_id);
    openByAgent.set(aid, (openByAgent.get(aid) || 0) + 1);
  }

  const membersByAgent = new Map<string, number>();
  for (const row of membersRes.data || []) {
    const aid = String(row.agent_id || "");
    if (!aid) continue;
    membersByAgent.set(aid, (membersByAgent.get(aid) || 0) + 1);
  }

  return jsonOk({
    agents: agents.map((a) => {
      const id = a.id as string;
      const ad = adByAgent.get(id) || null;
      return {
        ...a,
        memberCount: membersByAgent.get(id) || 0,
        openOrders: openByAgent.get(id) || 0,
        ad: ad
          ? { title: ad.title, status: ad.status }
          : null,
      };
    }),
  });
}

export async function POST(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await getSessionFromRequest(req);
  if (!session || session.role !== "superadmin") {
    return jsonErr("Forbidden.", 403);
  }

  let body: { name?: string; username?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return jsonErr("Invalid JSON body.");
  }

  const name = String(body.name || "").trim() || "Agent";
  const username = String(body.username || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "");
  const password = String(body.password || "").trim();
  if (username.length < 3) return jsonErr("Username must be at least 3 characters.");
  if (password.length < 6) return jsonErr("Password must be at least 6 characters.");

  const db = getAdminDb();
  const password_hash = await hashPassword(password);
  const row = {
    username,
    password_hash,
    name,
    status: "active" as const,
  };
  let { data, error } = await db
    .from("agents")
    .insert(row)
    .select("id, username, name, status, created_at")
    .single();

  // Older schemas still require a unique agents.invite_code column.
  if (error && /invite_code/i.test(error.message || "")) {
    const retry = await db
      .from("agents")
      .insert({ ...row, invite_code: leftoverAgentCode() })
      .select("id, username, name, status, created_at")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    console.error("[admin/agents]", error.message);
    if (/duplicate|unique/i.test(error.message)) {
      return jsonErr("Username already taken.");
    }
    if (/relation .*agents/i.test(error.message)) {
      return jsonErr(
        "Missing agents table. Run web/supabase/AGENT_PORTAL.sql.",
        503,
        "MIGRATION_REQUIRED",
      );
    }
    return jsonErr("Could not create agent.", 500);
  }

  await db.from("audits").insert({
    actor_id: session.sub,
    actor_role: "superadmin",
    action: "agent:create",
    meta: username,
  });

  return jsonOk({ agent: data });
}
