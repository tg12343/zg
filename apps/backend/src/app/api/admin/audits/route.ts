import { jsonErr, jsonOk } from "@/lib/api/http";
import { isSession, requireAdmin } from "@/lib/auth/require-admin";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function GET(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await requireAdmin(req);
  if (!isSession(session)) return session;

  const url = new URL(req.url);
  const limit = Math.min(
    200,
    Math.max(1, Number(url.searchParams.get("limit") || 80)),
  );

  const db = getAdminDb();
  const { data, error } = await db
    .from("audits")
    .select("id, actor_id, actor_role, action, meta, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("[admin/audits]", error.message);
    return jsonErr("Failed to load audits.", 500);
  }

  return jsonOk({
    audits: (data || []).map((row) => ({
      id: row.id as string,
      actorId: row.actor_id ? String(row.actor_id) : "",
      actorRole: String(row.actor_role || ""),
      action: String(row.action || ""),
      meta: row.meta ? String(row.meta) : "",
      createdAt: row.created_at as string,
    })),
  });
}
