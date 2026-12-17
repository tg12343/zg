import { hitRateLimit } from "@/lib/api/rate-limit";
import { jsonErr, jsonOk, normalizePhone } from "@/lib/api/http";
import { verifyPassword } from "@/lib/auth/password";
import { setSessionCookie } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getAdminDb } from "@/lib/supabase/admin";
import type { Role } from "@/lib/types";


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
  const limit = hitRateLimit(`login:${ip}`, 10, 60_000);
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
  if (phone.length !== 10 || !password) {
    return jsonErr("Enter valid mobile and password.");
  }

  const db = getAdminDb();
  const { data: user, error } = await db
    .from("users")
    .select(
      "id, phone, password_hash, role, status, name, balance_usdt, balance_inr, invite_code",
    )
    .eq("phone", phone)
    .maybeSingle();

  if (error) {
    console.error("[auth/login]", error.message);
    if (error.code === "42501" || /permission denied/i.test(error.message)) {
      return jsonErr(
        "Database grants missing. Run web/supabase/GRANTS.sql in Supabase SQL Editor.",
        503,
        "GRANTS_REQUIRED",
      );
    }
    return jsonErr("Login failed. Try again.", 500);
  }
  if (!user) return jsonErr("Invalid mobile or password.", 401);
  // Staff use agents / admins tables — never phone-login from users
  if (user.role && user.role !== "user") {
    return jsonErr("Use the agent or admin portal to sign in.", 403);
  }
  if (!user.password_hash || String(user.phone || "").startsWith("0")) {
    return jsonErr(
      "Finish setup first — register again with email OTP, then set mobile & password on profile.",
      401,
      "NEEDS_SETUP",
    );
  }

  const ok = await verifyPassword(password, user.password_hash);
  if (!ok) return jsonErr("Invalid mobile or password.", 401);
  if (user.status === "locked") {
    return jsonErr("Account locked by admin.", 403);
  }

  const role = "user" as Role;
  const sessionToken = await setSessionCookie({
    sub: user.id,
    phone: user.phone,
    role,
  });

  await db.from("audits").insert({
    actor_id: user.id,
    actor_role: role,
    action: `login:${role}`,
    meta: phone,
  });

  return jsonOk({
    id: user.id,
    phone: user.phone,
    name: user.name,
    role,
    inviteCode: user.invite_code,
    balanceUsdt: Number(user.balance_usdt),
    balanceInr: Number(user.balance_inr),
    sessionToken,
  });
}
