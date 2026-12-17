import { hitRateLimit } from "@/lib/api/rate-limit";
import { jsonErr, jsonOk } from "@/lib/api/http";
import { verifyPassword } from "@/lib/auth/password";
import { setSessionCookie } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getAdminDb } from "@/lib/supabase/admin";

export async function POST(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr(
      "Supabase not configured. Fill web/.env.local (see .env.example).",
      503,
      "SUPABASE_NOT_CONFIGURED",
    );
  }

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";
  const limit = hitRateLimit(`agent-login:${ip}`, 10, 60_000);
  if (!limit.allowed) {
    return jsonErr(`Too many attempts. Retry in ${limit.retryAfterSec}s.`, 429);
  }

  let body: { username?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return jsonErr("Invalid JSON body.");
  }

  const username = String(body.username || "")
    .trim()
    .toLowerCase();
  const password = String(body.password || "");
  if (username.length < 3 || !password) {
    return jsonErr("Enter username and password.");
  }

  const db = getAdminDb();
  const { data: agent, error } = await db
    .from("agents")
    .select("id, username, password_hash, name, status, invite_code")
    .eq("username", username)
    .maybeSingle();

  if (error) {
    console.error("[auth/agent/login]", error.message);
    if (/relation .*agents.* does not exist|Could not find the table/i.test(error.message)) {
      return jsonErr(
        "Database missing agents table. Run web/supabase/AGENT_PORTAL.sql.",
        503,
        "MIGRATION_REQUIRED",
      );
    }
    return jsonErr("Login failed. Try again.", 500);
  }
  if (!agent) return jsonErr("Invalid username or password.", 401);

  const ok = await verifyPassword(password, agent.password_hash || "");
  if (!ok) return jsonErr("Invalid username or password.", 401);
  if (agent.status === "locked") {
    return jsonErr("Agent account locked.", 403);
  }

  const sessionToken = await setSessionCookie({
    sub: agent.id,
    phone: agent.username || username,
    role: "agent",
  });

  await db.from("audits").insert({
    actor_id: agent.id,
    actor_role: "agent",
    action: "login:agent",
    meta: username,
  });

  return jsonOk({
    id: agent.id,
    username: agent.username || username,
    name: agent.name,
    role: "agent" as const,
    inviteCode: agent.invite_code,
    balanceUsdt: 0,
    balanceInr: 0,
    sessionToken,
  });
}
