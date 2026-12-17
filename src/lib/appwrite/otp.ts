import "server-only";

import { createAppwriteAccount, isAppwriteConfigured } from "@/lib/appwrite/client";

function toE164India(phone10: string) {
  return `+91${phone10}`;
}

function errMessage(err: unknown, fallback: string) {
  if (err && typeof err === "object" && "message" in err) {
    return String((err as { message: string }).message);
  }
  if (err instanceof Error) return err.message;
  return fallback;
}

function errType(err: unknown) {
  if (err && typeof err === "object" && "type" in err) {
    return String((err as { type: string }).type);
  }
  return "";
}

/**
 * BitGate-style: Appwrite sends SMS OTP. We store token.$id for verify.
 * Requires paid Appwrite plan.
 */
export async function appwriteSendPhoneOtp(phone10: string): Promise<{
  tokenId: string;
  channel: "sms";
}> {
  if (!isAppwriteConfigured()) {
    throw new Error("Appwrite not configured");
  }
  const { account, ID } = createAppwriteAccount();
  try {
    const token = await account.createPhoneToken({
      userId: ID.unique(),
      phone: toE164India(phone10),
    });
    return { tokenId: token.$id, channel: "sms" };
  } catch (err) {
    const msg = errMessage(err, "Appwrite SMS OTP failed");
    const type = errType(err);
    if (
      type === "limit_auth_phone_exceeded" ||
      /phone authentication limit/i.test(msg) ||
      /billing cycle/i.test(msg)
    ) {
      throw new Error(
        "Appwrite Phone OTP needs a paid plan (Free has no SMS). Use OTP_PROVIDER=appwrite_email or demo.",
      );
    }
    throw new Error(msg);
  }
}

/**
 * Appwrite Email OTP — works on Free plan. Code lands in inbox.
 */
export async function appwriteSendEmailOtp(email: string): Promise<{
  tokenId: string;
  channel: "email";
}> {
  if (!isAppwriteConfigured()) {
    throw new Error("Appwrite not configured");
  }
  const normalized = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new Error("Enter a valid email address.");
  }
  const { account, ID } = createAppwriteAccount();
  try {
    const token = await account.createEmailToken({
      userId: ID.unique(),
      email: normalized,
    });
    return { tokenId: token.$id, channel: "email" };
  } catch (err) {
    throw new Error(errMessage(err, "Appwrite email OTP failed"));
  }
}

/**
 * Verify Appwrite phone/email OTP code. Short-lived session, then delete.
 * Users / passwords stay in Supabase — Appwrite is OTP-only.
 */
export async function appwriteVerifyOtp(
  tokenId: string,
  secret: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isAppwriteConfigured()) {
    return { ok: false, error: "Appwrite not configured" };
  }
  if (!tokenId) {
    return { ok: false, error: "OTP expired or not sent. Request a new one." };
  }
  const { account } = createAppwriteAccount();
  try {
    await account.createSession({ tokenId, secret: secret.trim() });
    try {
      await account.deleteSession({ sessionId: "current" });
    } catch {
      // best-effort cleanup
    }
    return { ok: true };
  } catch (err) {
    const msg = errMessage(err, "Invalid OTP.");
    if (/invalid|expired|user_invalid/i.test(msg)) {
      return { ok: false, error: "Invalid or expired OTP." };
    }
    return { ok: false, error: msg || "Invalid OTP." };
  }
}

/** @deprecated use appwriteVerifyOtp */
export const appwriteVerifyPhoneOtp = appwriteVerifyOtp;
