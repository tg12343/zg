import { hitRateLimit } from "@/lib/api/rate-limit";
import { jsonErr, jsonOk } from "@/lib/api/http";
import {
  pendingPhoneFromEmail,
  randomUnusablePasswordHash,
} from "@/lib/auth/pending-phone";
import { setSessionCookie } from "@/lib/auth/session";
import { verifyPhoneChallenge } from "@/lib/otp/verify";
import {
  allocateUserInviteCode,
  findUserReferrer,
} from "@/lib/referrals";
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
  const limit = hitRateLimit(`register:${ip}`, 5, 60_000);
  if (!limit.allowed) {
    return jsonErr(`Too many attempts. Retry in ${limit.retryAfterSec}s.`, 429);
  }

  let body: {
    name?: string;
    email?: string;
    otp?: string;
    invite?: string;
    tokenId?: string;
  };
  try {
    body = await req.json();
  } catch {
    return jsonErr("Invalid JSON body.");
  }

  const email = String(body.email || "")
    .trim()
    .toLowerCase();
  const name =
    String(body.name || "").trim() || email.split("@")[0] || "User";
  const inviteRaw = String(body.invite || "").trim().toUpperCase();
  const invite = inviteRaw || null;
  const otp = String(body.otp || "").trim();
  const tokenId = String(body.tokenId || "").trim();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonErr("Enter a valid email.");
  }
  if (!/^\d{4,8}$/.test(otp)) {
    return jsonErr("Enter the OTP sent to your email.");
  }

  const otpCheck = await verifyPhoneChallenge(email, "register", otp, tokenId);
  if (!otpCheck.ok) return jsonErr(otpCheck.error, 401, "OTP_INVALID");

  const db = getAdminDb();
  const { data: existing } = await db
    .from("users")
    .select("id")
    .ilike("email", email)
    .maybeSingle();
  if (existing) return jsonErr("Email already registered.", 409);

  let referredBy: string | null = null;
  let agentId: string | null = null;
  if (invite) {
    const found = await findUserReferrer(db, invite);
    if (!found.ok) return jsonErr(found.error, 400);
    referredBy = found.referrer?.inviteCode || null;
    agentId = found.referrer?.agentId || null;
  }

  const inviteCode = await allocateUserInviteCode(db);
  const phone = pendingPhoneFromEmail(email);
  const password_hash = await randomUnusablePasswordHash();

  const { data: user, error } = await db
    .from("users")
    .insert({
      phone,
      password_hash,
      name,
      email,
      role: "user",
      invite_code: inviteCode,
      referred_by: referredBy,
      agent_id: agentId,
      balance_usdt: 0,
      balance_inr: 0,
      status: "active",
    })
    .select(
      "id, phone, name, role, invite_code, balance_usdt, balance_inr, email",
    )
    .single();

  if (error || !user) {
    console.error("[auth/register]", error?.message);
    if (error?.code === "42501" || /permission denied/i.test(error?.message || "")) {
      return jsonErr(
        "Database grants missing. Run web/supabase/GRANTS.sql in Supabase SQL Editor.",
        503,
        "GRANTS_REQUIRED",
      );
    }
    if (error?.code === "23505") {
      if (/invite_code/i.test(error.message || "")) {
        return jsonErr("Could not allocate an invite code. Try again.", 500);
      }
      return jsonErr("Email already registered.", 409);
    }
    return jsonErr("Registration failed. Try again.", 500);
  }

  const sessionToken = await setSessionCookie({
    sub: user.id,
    phone: user.phone || "",
    role: "user",
  });

  await db.from("audits").insert({
    actor_id: user.id,
    actor_role: "user",
    action: "register",
    meta: email,
  });

  return jsonOk({
    id: user.id,
    phone: user.phone,
    name: user.name,
    email: user.email,
    role: "user" as const,
    inviteCode: user.invite_code,
    balanceUsdt: Number(user.balance_usdt),
    balanceInr: Number(user.balance_inr),
    needsSetup: true,
    sessionToken,
  });
}
