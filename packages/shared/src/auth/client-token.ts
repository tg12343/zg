/** Cross-host JWT stash (www → app.*). Survives refresh via localStorage. */
export const CLIENT_SESSION_TOKEN_KEY = "zingpay_session_jwt";

export function stashClientSessionToken(token: string | undefined | null) {
  if (typeof window === "undefined") return;
  const t = String(token || "").trim();
  if (!t) return;
  try {
    localStorage.setItem(CLIENT_SESSION_TOKEN_KEY, t);
  } catch {
    /* quota / private mode — fall back to sessionStorage */
    try {
      sessionStorage.setItem(CLIENT_SESSION_TOKEN_KEY, t);
    } catch {
      /* ignore */
    }
  }
}

export function readClientSessionToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const fromLocal = localStorage.getItem(CLIENT_SESSION_TOKEN_KEY);
    if (fromLocal) return fromLocal;
  } catch {
    /* ignore */
  }
  try {
    return sessionStorage.getItem(CLIENT_SESSION_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function clearClientSessionToken() {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(CLIENT_SESSION_TOKEN_KEY);
  } catch {
    /* ignore */
  }
  try {
    sessionStorage.removeItem(CLIENT_SESSION_TOKEN_KEY);
  } catch {
    /* ignore */
  }
}
