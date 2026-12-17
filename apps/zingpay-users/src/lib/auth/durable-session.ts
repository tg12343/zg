import type { Role } from "@/lib/types";
import {
  clearClientSessionToken,
  readClientSessionToken,
  stashClientSessionToken,
} from "@/lib/auth/client-token";

const AUTH_KEY = "zingpay_auth_v1";

export type DurableSession = {
  userId: string;
  phone: string;
  role: Role;
};

/** Small auth snapshot — separate from the big zustand store (avoids quota wipes). */
export function saveDurableSession(
  session: DurableSession,
  token?: string | null,
) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(AUTH_KEY, JSON.stringify(session));
  } catch {
    /* quota / private mode */
  }
  if (token) stashClientSessionToken(token);
}

export function readDurableSession(): DurableSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DurableSession;
    if (
      !parsed?.userId ||
      (parsed.role !== "user" &&
        parsed.role !== "agent" &&
        parsed.role !== "superadmin")
    ) {
      return null;
    }
    return {
      userId: parsed.userId,
      phone: String(parsed.phone || ""),
      role: parsed.role,
    };
  } catch {
    return null;
  }
}

export function clearDurableSession() {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(AUTH_KEY);
  } catch {
    /* ignore */
  }
  clearClientSessionToken();
}

export function readStoredSessionToken() {
  return readClientSessionToken();
}
