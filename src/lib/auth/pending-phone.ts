import "server-only";

import { createHash, randomBytes } from "crypto";
import { hashPassword } from "@/lib/auth/password";

/** Placeholder mobile until user sets a real +91 number on profile. Starts with 0 (invalid IN mobile). */
export function pendingPhoneFromEmail(email: string): string {
  const digest = createHash("sha256")
    .update(`pending:${email.trim().toLowerCase()}`)
    .digest();
  let digits = "";
  for (let i = 0; i < digest.length && digits.length < 9; i++) {
    digits += String(digest[i] % 10);
  }
  return `0${digits.slice(0, 9)}`;
}

export function isPendingPhone(phone: string | null | undefined): boolean {
  const p = String(phone || "").replace(/\D/g, "");
  return p.length === 0 || p.startsWith("0");
}

export function needsProfileSetup(user: {
  phone?: string | null;
  password_hash?: string | null;
}): boolean {
  return isPendingPhone(user.phone);
}

export async function randomUnusablePasswordHash() {
  return hashPassword(randomBytes(32).toString("hex"));
}
