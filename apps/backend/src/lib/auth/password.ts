import "server-only";

import bcrypt from "bcryptjs";

const ROUNDS = 10;

/** Hash with bcrypt (industry default for password-at-rest). */
export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(String(plain || ""), ROUNDS);
}

/**
 * Verify password against stored hash.
 * Accepts legacy plain-text rows once (then callers should re-hash on next change).
 */
export async function verifyPassword(
  plain: string,
  stored: string,
): Promise<boolean> {
  if (!stored) return false;
  if (stored.startsWith("$2")) {
    return bcrypt.compare(plain, stored);
  }
  // Legacy plain-text seed / old rows — still verify, migrate by re-saving later
  return plain === stored;
}

export function looksHashed(stored: string | null | undefined): boolean {
  return Boolean(stored && stored.startsWith("$2"));
}
