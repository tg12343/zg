import { hitRateLimit } from "@/lib/api/rate-limit";
import { jsonErr, jsonOk, normalizePhone } from "@/lib/api/http";
import { appwriteSendEmailOtp, appwriteSendPhoneOtp } from "@/lib/appwrite/otp";
import { deliverOtp, getOtpProvider } from "@/lib/otp/provider";
import { setOtpChallengeCookie } from "@/lib/otp/challenge-cookie";
import {
  generateOtpCode,
  otpIdentity,
  saveAppwriteOtp,
  saveOtp,
  type OtpPurpose,
} from "@/lib/otp/store";
import { getAdminDb } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

function normalizeEmail(raw: string) {
  return String(raw || "")
    .trim()
    .toLowerCase();
}

export async function POST(req: Request) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";
  const limit = hitRateLimit(`otp:${ip}`, 5, 60_000);
  if (!limit.allowed) {
    return jsonErr(`Too many OTP requests. Retry in ${limit.retryAfterSec}s.`, 429);
  }

  let body: { phone?: string; purpose?: string; email?: string };
  try {
    body = await req.json();
  } catch {
    return jsonErr("Invalid JSON body.");
  }

  const purpose = (body.purpose === "forgot" ? "forgot" : "register") as OtpPurpose;
  const email = normalizeEmail(body.email || "");
  const phone = normalizePhone(body.phone || "");
  const provider = getOtpProvider();

  // Email-first register: only email required
  if (purpose === "register" && (provider === "appwrite_email" || provider === "demo")) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonErr("Enter a valid email.");
    }

    if (isSupabaseConfigured()) {
      const db = getAdminDb();
      const { data: existing } = await db
        .from("users")
        .select("id")
        .ilike("email", email)
        .maybeSingle();
      if (existing) {
        return jsonErr("Email already registered. Please sign in.", 409, "EMAIL_EXISTS");
      }
    }

    const idKey = otpIdentity(email);
    const emailLimit = hitRateLimit(`otp-email:${idKey}`, 3, 10 * 60_000);
    if (!emailLimit.allowed) {
      return jsonErr(`OTP already sent. Retry in ${emailLimit.retryAfterSec}s.`, 429);
    }

    try {
      if (provider === "appwrite_email") {
        const { tokenId, channel } = await appwriteSendEmailOtp(email);
        saveAppwriteOtp(email, purpose, tokenId, email);
        await setOtpChallengeCookie({
          purpose,
          identity: otpIdentity(email),
          tokenId,
          ttlMs: 15 * 60_000,
        });
        return jsonOk({
          sent: true as const,
          channel,
          expiresInSec: 900,
          provider: "appwrite_email",
          tokenId,
          emailHint: email.replace(/(.{2}).+(@.+)/, "$1***$2"),
        });
      }

      const code = generateOtpCode();
      saveOtp(email, purpose, code);
      return jsonOk({
        sent: true as const,
        channel: "demo",
        expiresInSec: 300,
        provider: "demo",
        debugCode: code,
        emailHint: email.replace(/(.{2}).+(@.+)/, "$1***$2"),
      });
    } catch (err) {
      console.error("[otp/send]", err);
      return jsonErr(
        err instanceof Error ? err.message : "Failed to send OTP.",
        502,
      );
    }
  }

  // Forgot / phone SMS paths still use phone
  if (phone.length !== 10) {
    return jsonErr("Enter a valid 10-digit mobile.");
  }
  if (provider === "appwrite_email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonErr("Enter a valid email for OTP.");
  }

  if (isSupabaseConfigured()) {
    const db = getAdminDb();
    const { data: existing } = await db
      .from("users")
      .select("id, email")
      .eq("phone", phone)
      .maybeSingle();

    if (purpose === "register" && existing) {
      return jsonErr("Mobile already registered. Please sign in.", 409, "PHONE_EXISTS");
    }
    if (purpose === "forgot" && !existing) {
      return jsonErr("Mobile not found. Please register first.", 404, "PHONE_NOT_FOUND");
    }
    if (
      purpose === "forgot" &&
      provider === "appwrite_email" &&
      existing?.email &&
      email &&
      existing.email.toLowerCase() !== email
    ) {
      return jsonErr("Email does not match this account.", 400, "EMAIL_MISMATCH");
    }
  }

  const phoneLimit = hitRateLimit(`otp-phone:${phone}`, 3, 10 * 60_000);
  if (!phoneLimit.allowed) {
    return jsonErr(`OTP already sent. Retry in ${phoneLimit.retryAfterSec}s.`, 429);
  }

  try {
    if (provider === "appwrite") {
      const { tokenId, channel } = await appwriteSendPhoneOtp(phone);
      saveAppwriteOtp(phone, purpose, tokenId);
      await setOtpChallengeCookie({
        purpose,
        identity: otpIdentity(phone),
        tokenId,
      });
      return jsonOk({
        sent: true as const,
        channel,
        expiresInSec: 300,
        provider: "appwrite",
        tokenId,
      });
    }

    if (provider === "appwrite_email") {
      const sendTo =
        email ||
        (isSupabaseConfigured()
          ? (
              await getAdminDb()
                .from("users")
                .select("email")
                .eq("phone", phone)
                .maybeSingle()
            ).data?.email
          : "") ||
        "";
      const em = normalizeEmail(String(sendTo));
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
        return jsonErr("No email on this account. Contact support.");
      }
      const { tokenId, channel } = await appwriteSendEmailOtp(em);
      saveAppwriteOtp(phone, purpose, tokenId, em);
      await setOtpChallengeCookie({
        purpose,
        identity: otpIdentity(phone),
        tokenId,
        ttlMs: 15 * 60_000,
      });
      return jsonOk({
        sent: true as const,
        channel,
        expiresInSec: 900,
        provider: "appwrite_email",
        tokenId,
        emailHint: em.replace(/(.{2}).+(@.+)/, "$1***$2"),
      });
    }

    const code = generateOtpCode();
    saveOtp(phone, purpose, code);
    const { channel } = await deliverOtp({ phone, code, purpose });
    const payload: {
      sent: true;
      channel: string;
      expiresInSec: number;
      provider: string;
      debugCode?: string;
    } = {
      sent: true,
      channel,
      expiresInSec: 300,
      provider,
    };
    if (provider === "demo" || provider === "console") {
      payload.debugCode = code;
    }
    return jsonOk(payload);
  } catch (err) {
    console.error("[otp/send]", err);
    return jsonErr(
      err instanceof Error ? err.message : "Failed to send OTP.",
      502,
    );
  }
}
