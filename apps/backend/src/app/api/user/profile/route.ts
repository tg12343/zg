import { jsonErr, jsonOk } from "@/lib/api/http";
import { hitRateLimit } from "@/lib/api/rate-limit";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { getSessionFromRequest } from "@/lib/auth/session";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function PATCH(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }
  const session = await getSessionFromRequest(req);
  if (!session) return jsonErr("Not authenticated.", 401);
  if (session.role !== "user") return jsonErr("Forbidden.", 403);

  const limit = hitRateLimit(`profile:${session.sub}`, 40, 15 * 60 * 1000);
  if (!limit.allowed) {
    return jsonErr("Too many updates. Try again shortly.", 429);
  }

  const body = (await req.json().catch(() => null)) as {
    avatarUrl?: string | null;
    mpin?: string;
    currentMpin?: string;
  } | null;

  const db = getAdminDb();
  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (body && "avatarUrl" in body) {
    const avatarUrl =
      body.avatarUrl == null ? null : String(body.avatarUrl).trim();
    if (avatarUrl === null || avatarUrl === "") {
      patch.avatar_url = null;
    } else {
      if (!avatarUrl.startsWith("data:image/") && !avatarUrl.startsWith("http")) {
        return jsonErr("Invalid avatar image.");
      }
      if (avatarUrl.length > 350_000) {
        return jsonErr("Photo is too large. Use a smaller image.");
      }
      patch.avatar_url = avatarUrl;
    }
  }

  if (body?.mpin !== undefined) {
    const mpin = String(body.mpin || "").trim();
    if (!/^\d{4}$/.test(mpin)) {
      return jsonErr("MPIN must be 4 digits.");
    }

    const { data: row } = await db
      .from("users")
      .select("mpin_hash")
      .eq("id", session.sub)
      .maybeSingle();

    const existingHash = row?.mpin_hash ? String(row.mpin_hash) : "";
    if (existingHash) {
      const current = String(body.currentMpin || "").trim();
      const ok = await verifyPassword(current, existingHash);
      if (!ok) return jsonErr("Current MPIN does not match.");
    }

    patch.mpin_hash = await hashPassword(mpin);
  }

  if (Object.keys(patch).length <= 1) {
    return jsonErr("Nothing to update.");
  }

  const { data, error } = await db
    .from("users")
    .update(patch)
    .eq("id", session.sub)
    .select("avatar_url, mpin_hash")
    .maybeSingle();

  if (error || !data) {
    console.error("[user/profile PATCH]", error?.message);
    return jsonErr("Could not save profile.", 500);
  }

  return jsonOk({
    avatarUrl: data.avatar_url || undefined,
    hasMpin: Boolean(data.mpin_hash),
  });
}
