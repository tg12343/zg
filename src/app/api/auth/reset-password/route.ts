import { hitRateLimit } from "@/lib/api/rate-limit";
import { jsonErr, jsonOk, normalizePhone } from "@/lib/api/http";
import { hashPassword } from "@/lib/auth/password";
import { verifyPhoneChallenge } from "@/lib/otp/verify";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function POST(req: Request) {
  if (!isSupabaseConfigured()) {
    return jsonErr("Supabase not configured.", 503, "SUPABASE_NOT_CONFIGURED");
  }

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";
  const limit = hitRateLimit(`reset:${ip}`, 5, 60_000);
  if (!limit.allowed) {
    return jsonErr(`Too many attempts. Retry in ${limit.retryAfterSec}s.`, 429);
  }

  let body: {
    phone?: string;
    password?: string;
    otp?: string;
    tokenId?: string;
  };
  try {
    body = await req.json();
  } catch {
    return jsonErr("Invalid JSON body.");
  }

  const phone = normalizePhone(body.phone || "");
  const password = String(body.password || "");
  const otp = String(body.otp || "").trim();
  const tokenId = String(body.tokenId || "").trim();

  if (phone.length !== 10 || password.length < 6) {
    return jsonErr("Valid mobile and new password (min 6) required.");
  }
  if (!/^\d{4,8}$/.test(otp)) {
    return jsonErr("Enter the OTP sent to your email.");
  }

  const otpCheck = await verifyPhoneChallenge(phone, "forgot", otp, tokenId);
  if (!otpCheck.ok) return jsonErr(otpCheck.error, 401, "OTP_INVALID");

  const db = getAdminDb();
  const password_hash = await hashPassword(password);
  const patch: { password_hash: string; updated_at: string; email?: string } = {
    password_hash,
    updated_at: new Date().toISOString(),
  };
  if (otpCheck.ok && otpCheck.email) {
    patch.email = otpCheck.email;
  }
  const { data, error } = await db
    .from("users")
    .update(patch)
    .eq("phone", phone)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("[auth/reset]", error.message);
    return jsonErr("Reset failed. Try again.", 500);
  }
  if (!data) return jsonErr("Mobile not found.", 404);

  await db.from("audits").insert({
    actor_id: data.id,
    actor_role: "user",
    action: "password_reset",
    meta: phone,
  });

  return jsonOk({ reset: true });
}
