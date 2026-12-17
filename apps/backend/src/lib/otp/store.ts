import "server-only";

import { createHash, randomInt, timingSafeEqual } from "crypto";

export type OtpPurpose = "register" | "forgot";

type LocalChallenge = {
  kind: "local";
  hash: string;
  expiresAt: number;
  attempts: number;
};

type AppwriteChallenge = {
  kind: "appwrite";
  tokenId: string;
  email?: string;
  expiresAt: number;
  attempts: number;
};

type Challenge = LocalChallenge | AppwriteChallenge;

const challenges = new Map<string, Challenge>();

const TTL_MS = 10 * 60_000;
const MAX_ATTEMPTS = 5;

/** Identity key: phone digits or `mail:user@x.com` */
export function otpIdentity(phoneOrEmail: string) {
  const raw = String(phoneOrEmail || "").trim();
  if (raw.includes("@")) return `mail:${raw.toLowerCase()}`;
  return raw.replace(/\D/g, "").slice(-10);
}

function key(identity: string, purpose: OtpPurpose) {
  return `${purpose}:${identity}`;
}

function hashCode(identity: string, purpose: OtpPurpose, code: string) {
  return createHash("sha256")
    .update(`${identity}:${purpose}:${code}:${process.env.SESSION_SECRET || "dev"}`)
    .digest("hex");
}

export function generateOtpCode(): string {
  return String(randomInt(1000, 10000));
}

export function saveOtp(identity: string, purpose: OtpPurpose, code: string) {
  const id = otpIdentity(identity);
  challenges.set(key(id, purpose), {
    kind: "local",
    hash: hashCode(id, purpose, code),
    expiresAt: Date.now() + TTL_MS,
    attempts: 0,
  });
}

export function saveAppwriteOtp(
  identity: string,
  purpose: OtpPurpose,
  tokenId: string,
  email?: string,
) {
  const id = otpIdentity(identity);
  challenges.set(key(id, purpose), {
    kind: "appwrite",
    tokenId,
    email: email?.trim().toLowerCase() || (id.startsWith("mail:") ? id.slice(5) : undefined),
    expiresAt: Date.now() + TTL_MS,
    attempts: 0,
  });
}

export function getAppwriteChallengeEmail(
  identity: string,
  purpose: OtpPurpose,
): string | null {
  const row = challenges.get(key(otpIdentity(identity), purpose));
  if (!row || row.kind !== "appwrite") return null;
  return row.email || null;
}

export function getAppwriteTokenId(
  identity: string,
  purpose: OtpPurpose,
): string | null {
  const id = otpIdentity(identity);
  const row = challenges.get(key(id, purpose));
  if (!row || row.kind !== "appwrite") return null;
  if (row.expiresAt < Date.now()) {
    challenges.delete(key(id, purpose));
    return null;
  }
  return row.tokenId;
}

export function bumpOtpAttempt(
  identity: string,
  purpose: OtpPurpose,
): { ok: true } | { ok: false; error: string } {
  const id = otpIdentity(identity);
  const row = challenges.get(key(id, purpose));
  if (!row) return { ok: false, error: "OTP expired or not sent. Request a new one." };
  if (row.expiresAt < Date.now()) {
    challenges.delete(key(id, purpose));
    return { ok: false, error: "OTP expired. Request a new one." };
  }
  if (row.attempts >= MAX_ATTEMPTS) {
    challenges.delete(key(id, purpose));
    return { ok: false, error: "Too many wrong attempts. Request a new OTP." };
  }
  row.attempts += 1;
  return { ok: true };
}

export function verifyOtp(
  identity: string,
  purpose: OtpPurpose,
  code: string,
): { ok: true } | { ok: false; error: string } {
  const id = otpIdentity(identity);
  const row = challenges.get(key(id, purpose));
  if (!row) return { ok: false, error: "OTP expired or not sent. Request a new one." };
  if (row.kind !== "local") {
    return { ok: false, error: "OTP challenge mismatch. Request a new OTP." };
  }
  if (row.expiresAt < Date.now()) {
    challenges.delete(key(id, purpose));
    return { ok: false, error: "OTP expired. Request a new one." };
  }
  if (row.attempts >= MAX_ATTEMPTS) {
    challenges.delete(key(id, purpose));
    return { ok: false, error: "Too many wrong attempts. Request a new OTP." };
  }

  row.attempts += 1;
  const expected = Buffer.from(row.hash);
  const got = Buffer.from(hashCode(id, purpose, code.trim()));
  if (expected.length !== got.length || !timingSafeEqual(expected, got)) {
    return { ok: false, error: "Invalid OTP." };
  }

  challenges.delete(key(id, purpose));
  return { ok: true };
}

export function consumeOtpOk(identity: string, purpose: OtpPurpose) {
  challenges.delete(key(otpIdentity(identity), purpose));
}
