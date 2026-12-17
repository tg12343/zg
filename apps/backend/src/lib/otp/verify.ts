import "server-only";

import { appwriteVerifyOtp } from "@/lib/appwrite/otp";
import {
  clearOtpChallengeCookie,
  readOtpChallengeCookie,
} from "@/lib/otp/challenge-cookie";
import { isAppwriteOtpProvider } from "@/lib/otp/provider";
import {
  bumpOtpAttempt,
  consumeOtpOk,
  getAppwriteChallengeEmail,
  getAppwriteTokenId,
  otpIdentity,
  verifyOtp,
  type OtpPurpose,
} from "@/lib/otp/store";

/** Verify OTP — identity is phone or email. Pass tokenId from client when using Appwrite. */
export async function verifyPhoneChallenge(
  identity: string,
  purpose: OtpPurpose,
  code: string,
  tokenIdFromClient?: string,
): Promise<
  { ok: true; email?: string | null } | { ok: false; error: string }
> {
  const id = otpIdentity(identity);
  if (isAppwriteOtpProvider()) {
    const fromMemory = getAppwriteTokenId(id, purpose);
    const fromCookie = await readOtpChallengeCookie(purpose, id);
    const tokenId = (tokenIdFromClient || "").trim() || fromMemory || fromCookie;
    if (!tokenId) {
      return {
        ok: false,
        error: "OTP expired or not sent. Tap Resend code, then try again.",
      };
    }

    // Optional attempt tracking when memory row exists
    if (fromMemory) {
      const attempt = bumpOtpAttempt(id, purpose);
      if (!attempt.ok) return attempt;
    }

    const email =
      getAppwriteChallengeEmail(id, purpose) ||
      (id.startsWith("mail:") ? id.slice(5) : null);
    const result = await appwriteVerifyOtp(tokenId, code);
    if (result.ok) {
      consumeOtpOk(id, purpose);
      await clearOtpChallengeCookie();
      return { ok: true, email };
    }
    return result;
  }
  return verifyOtp(id, purpose, code);
}
