import { jsonErr, jsonOk } from "@/lib/api/http";
import { AGENT_USER_COLS, mapAgentUser } from "@/lib/agent-users";
import { isSession, requireAgent } from "@/lib/auth/require-agent";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function GET(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await requireAgent(req);
  if (!isSession(session)) return session;

  const db = getAdminDb();
  let query = db
    .from("users")
    .select(AGENT_USER_COLS)
    .eq("role", "user")
    .order("created_at", { ascending: false })
    .limit(500);

  if (session.role === "agent") {
    query = query.eq("agent_id", session.sub);
  }

  const { data, error } = await query;
  if (error) {
    console.error("[agent/users]", error.message);
    return jsonErr("Failed to load users.", 500);
  }

  return jsonOk({
    users: (data || []).map((row) =>
      mapAgentUser(row as Record<string, unknown>),
    ),
  });
}
