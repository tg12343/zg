import { hitRateLimit } from "@/lib/api/rate-limit";
import { jsonErr, jsonOk, normalizePhone } from "@/lib/api/http";
import { isPendingPhone } from "@/lib/auth/pending-phone";
import { hashPassword } from "@/lib/auth/password";
import { getSessionFromRequest, setSessionCookie } from "@/lib/auth/session";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function POST(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }

  const session = await getSessionFromRequest(req);
  if (!session) return jsonErr("Not authenticated.", 401);

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";
  const limit = hitRateLimit(`profile-setup:${session.sub}`, 8, 60_000);
  if (!limit.allowed) {
    return jsonErr(`Too many attempts. Retry in ${limit.retryAfterSec}s.`, 429);
  }

  let body: { phone?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return jsonErr("Invalid JSON body.");
  }

  const phone = normalizePhone(body.phone || "");
  const password = String(body.password || "");

  if (phone.length !== 10 || phone.startsWith("0")) {
    return jsonErr("Enter a valid 10-digit Indian mobile.");
  }
  if (!/^[6-9]/.test(phone)) {
    return jsonErr("Enter a valid Indian mobile number.");
  }
  if (password.length < 6) {
    return jsonErr("Password must be at least 6 characters.");
  }

  const db = getAdminDb();

  const { data: taken } = await db
    .from("users")
    .select("id")
    .eq("phone", phone)
    .neq("id", session.sub)
    .maybeSingle();
  if (taken) return jsonErr("This mobile is already used by another account.", 409);

  const password_hash = await hashPassword(password);
  const { data: user, error } = await db
    .from("users")
    .update({
      phone,
      password_hash,
      updated_at: new Date().toISOString(),
    })
    .eq("id", session.sub)
    .select(
      "id, phone, name, role, invite_code, balance_usdt, balance_inr, email",
    )
    .single();

  if (error || !user) {
    console.error("[auth/profile/setup]", error?.message);
    return jsonErr("Could not save. Try again.", 500);
  }

  const sessionToken = await setSessionCookie({
    sub: user.id,
    phone: user.phone,
    role: user.role as "user" | "agent" | "superadmin",
  });

  await db.from("audits").insert({
    actor_id: user.id,
    actor_role: user.role,
    action: "profile_setup",
    meta: phone,
  });

  return jsonOk({
    id: user.id,
    phone: user.phone,
    name: user.name,
    email: user.email,
    role: user.role,
    inviteCode: user.invite_code,
    balanceUsdt: Number(user.balance_usdt),
    balanceInr: Number(user.balance_inr),
    needsSetup: isPendingPhone(user.phone),
    sessionToken,
  });
}
